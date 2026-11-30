import { useState } from 'react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, LoadingState, ProgressBar, Select } from '../../components/ui'
import { RequiredScoreCalculator } from '../../components/forms/RequiredScoreCalculator'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { objectiveStatus } from '../../services/calculations'
import type { Objective } from '../../types'
import { OBJECTIVE_STATUS_LABELS, OBJECTIVE_TYPE_LABELS, OBJECTIVE_UNITS } from '../../utils/labels'
import { formatDate, formatNote, formatPercent } from '../../utils/format'
import { resolveSettings } from '../../utils/settings'
import { ObjectiveFormModal } from './ObjectiveFormModal'

export function ObjectivesPage() {
  const { data, error, run } = useAppData()
  const [form, setForm] = useState<Objective | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<Objective | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [calcSubjectId, setCalcSubjectId] = useState('')

  if (!data) return <LoadingState error={error} />

  const settings = resolveSettings(data.settings)
  const active = data.subjects.filter((s) => !s.isArchived)
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]))
  const ctx = {
    subjects: active,
    evaluations: data.evaluations.filter((e) => active.some((s) => s.id === e.subjectId)),
    chapters: data.chapters.filter((c) => active.some((s) => s.id === c.subjectId)),
    mode: settings.calculationPreferences.generalAverageMode,
    weights: settings.calculationPreferences.subjectWeights,
  }

  const order = { active: 0, done: 1, cancelled: 2 }
  const objectives = [...data.objectives].sort((a, b) => order[a.status] - order[b.status] || (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))

  const calcSubject = active.find((s) => s.id === calcSubjectId) ?? null

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.id
    setToDelete(null)
    setActionError(await run(() => storage.deleteObjective(id)))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Objectifs</h1>
        <Button onClick={() => setForm('new')}>Ajouter un objectif</Button>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {objectives.length === 0 ? (
        <Card>
          <EmptyState title="Aucun objectif" description="Fixez une moyenne cible générale ou par matière, ou un objectif de progression des chapitres." actionLabel="Ajouter un objectif" onAction={() => setForm('new')} />
        </Card>
      ) : (
        <ul className="space-y-3">
          {objectives.map((o) => {
            const st = objectiveStatus(o, ctx)
            const isPercent = OBJECTIVE_UNITS[o.type] === '%'
            const fmt = (v: number | null) => (isPercent ? formatPercent(v) : v === null ? '—' : `${formatNote(v)} / 20`)
            return (
              <li key={o.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-medium">
                        {OBJECTIVE_TYPE_LABELS[o.type]}
                        {o.subjectId ? ` · ${subjectName.get(o.subjectId) ?? 'matière supprimée'}` : ''}
                      </h2>
                      <p className="mt-1 text-sm text-text-secondary">
                        Actuel : {fmt(st.current)} · Cible : {fmt(st.target)}
                        {o.deadline ? ` · avant le ${formatDate(o.deadline)}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Badge variant={o.status === 'active' ? 'accent' : o.status === 'done' ? 'success' : 'default'}>{OBJECTIVE_STATUS_LABELS[o.status]}</Badge>
                      {o.status === 'active' && (
                        <Badge variant={st.reached ? 'success' : st.current === null ? 'default' : 'warning'}>
                          {st.reached ? 'Cible atteinte' : st.current === null ? 'Pas de donnée' : 'Pas encore atteinte'}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={st.progress} label="Avancement vers la cible" />
                  </div>
                  {st.gap !== null && st.gap > 0 && (
                    <p className="mt-2 text-sm text-text-secondary">Écart restant : {isPercent ? formatPercent(st.gap) : `${formatNote(st.gap)} point(s)`}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setForm(o)} aria-label={`Modifier l’objectif ${OBJECTIVE_TYPE_LABELS[o.type]}`}>Modifier</Button>
                    <Button size="sm" variant="danger" onClick={() => setToDelete(o)} aria-label={`Supprimer l’objectif ${OBJECTIVE_TYPE_LABELS[o.type]}`}>Supprimer</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <section aria-labelledby="calc-title" className="space-y-3">
        <h2 id="calc-title" className="text-lg font-medium">Quelle note pour atteindre mon objectif ?</h2>
        {active.length === 0 ? (
          <Card>
            <p className="text-sm text-text-secondary">Ajoutez une matière avec des notes pour utiliser le simulateur.</p>
          </Card>
        ) : (
          <>
            <div className="max-w-sm">
              <Select
                label="Matière"
                value={calcSubjectId}
                onChange={(e) => setCalcSubjectId(e.target.value)}
                options={[{ value: '', label: 'Choisir une matière' }, ...active.map((s) => ({ value: s.id, label: s.name }))]}
              />
            </div>
            {calcSubject && (
              <RequiredScoreCalculator
                key={calcSubject.id}
                evaluations={data.evaluations.filter((e) => e.subjectId === calcSubject.id)}
                defaultTarget={calcSubject.targetAverage}
              />
            )}
          </>
        )}
      </section>

      {form !== null && <ObjectiveFormModal key={form === 'new' ? 'new' : form.id} subjects={active} objective={form === 'new' ? null : form} onClose={() => setForm(null)} />}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer l’objectif ?"
        message="Cet objectif sera supprimé. Vos notes et chapitres ne sont pas modifiés."
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
