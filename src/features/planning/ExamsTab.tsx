import { useState } from 'react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { dayDiff } from '../../services/planner'
import type { PlanItem, UpcomingExam } from '../../types/planner'
import { formatDate, formatDay, plural } from '../../utils/format'
import { PLAN_STATUS_LABELS } from '../../utils/labels'
import { ExamFormModal } from './ExamFormModal'
import { PlanItemModal } from './PlanItemModal'
import { currentMoment, regeneratePlan, removeExam, removeItem, setItemStatus } from './planningActions'

const statusVariant = { proposed: 'warning', accepted: 'accent', done: 'success' } as const

export function ExamsTab() {
  const { data, run } = useAppData()
  const [now] = useState(() => currentMoment())
  const [form, setForm] = useState<UpcomingExam | 'new' | null>(null)
  const [editing, setEditing] = useState<{ item: PlanItem; exam: UpcomingExam } | null>(null)
  const [toDelete, setToDelete] = useState<UpcomingExam | null>(null)
  const [notice, setNotice] = useState<string[]>([])
  const [actionError, setActionError] = useState<string | null>(null)

  if (!data) return null
  const planner = data.planner
  const active = data.subjects.filter((s) => !s.isArchived)
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]))
  const chapterTitle = new Map(data.chapters.map((c) => [c.id, c.title]))
  const exams = [...planner.exams].sort((a, b) => a.date.localeCompare(b.date))

  async function save(next: typeof planner, warnings: string[] = []) {
    setActionError(null)
    const err = await run(() => storage.savePlanner(next))
    if (err) setActionError(err)
    else setNotice(warnings)
  }

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.id
    setToDelete(null)
    await save(removeExam(planner, id))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Ajoutez une évaluation à venir : des séances de révision sont proposées dans vos moments libres.</p>
        <Button onClick={() => setForm('new')} disabled={active.length === 0}>Ajouter une évaluation</Button>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {notice.map((w) => (
        <Alert key={w} tone="warning">{w}</Alert>
      ))}

      {exams.length === 0 ? (
        <Card>
          <EmptyState
            title="Aucune évaluation à venir"
            description={active.length === 0 ? 'Ajoutez d’abord une matière et des chapitres.' : 'Ajoutez un DS ou un contrôle pour obtenir un planning de révision.'}
            actionLabel={active.length === 0 ? undefined : 'Ajouter une évaluation'}
            onAction={() => setForm('new')}
          />
        </Card>
      ) : (
        <ul className="space-y-4">
          {exams.map((exam) => {
            const items = planner.planItems.filter((i) => i.examId === exam.id).sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
            const days = dayDiff(now.date, exam.date)
            const proposed = items.filter((i) => i.status === 'proposed')
            return (
              <li key={exam.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-medium">{exam.title} <span className="text-text-secondary">· {subjectName.get(exam.subjectId) ?? '—'}</span></h2>
                      <p className="text-sm text-text-secondary">
                        {formatDay(exam.date)}
                        {days !== null && days >= 0 ? ` · ${days === 0 ? 'aujourd’hui' : `dans ${plural(days, 'jour', 'jours')}`}` : ''}
                        {days !== null && days < 0 ? ' · passée' : ''}
                      </p>
                      <p className="mt-1 text-xs text-text-secondary">{exam.chapterIds.map((c) => chapterTitle.get(c) ?? '—').join(' · ')}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setForm(exam)}>Modifier</Button>
                      <Button size="sm" variant="danger" onClick={() => setToDelete(exam)} aria-label={`Supprimer l’évaluation ${exam.title}`}>Supprimer</Button>
                    </div>
                  </div>

                  {days !== null && days >= 1 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => save(setItemStatus(planner, proposed.map((i) => i.id), 'accepted'))} disabled={proposed.length === 0}>
                        Tout accepter ({proposed.length})
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          const res = regeneratePlan(planner, exam, data.chapters, data.notions, currentMoment())
                          void save(res.planner, res.warnings)
                        }}
                      >
                        Proposer un nouveau planning
                      </Button>
                    </div>
                  )}

                  {items.length === 0 ? (
                    <p className="mt-4 text-sm text-text-secondary">Aucune séance prévue.</p>
                  ) : (
                    <ul className="mt-4 divide-y divide-border text-sm">
                      {items.map((i) => (
                        <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <div>
                            <p className="font-medium">
                              {formatDay(i.date)} · {i.start}–{i.end}
                            </p>
                            <p className="text-text-secondary">{i.recap ? 'Synthèse de la veille' : (i.chapterId ? chapterTitle.get(i.chapterId) : null) ?? 'Révision'}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={statusVariant[i.status]}>{PLAN_STATUS_LABELS[i.status]}</Badge>
                            {i.status === 'proposed' && <Button size="sm" onClick={() => save(setItemStatus(planner, [i.id], 'accepted'))} aria-label={`Accepter la séance du ${formatDate(i.date)} à ${i.start}`}>Accepter</Button>}
                            {i.status === 'accepted' && <Button size="sm" variant="secondary" onClick={() => save(setItemStatus(planner, [i.id], 'done'))} aria-label={`Marquer la séance du ${formatDate(i.date)} comme faite`}>Fait</Button>}
                            {i.status !== 'done' && <Button size="sm" variant="secondary" onClick={() => setEditing({ item: i, exam })} aria-label={`Modifier la séance du ${formatDate(i.date)}`}>Modifier</Button>}
                            <Button size="sm" variant="danger" onClick={() => save(removeItem(planner, i.id))} aria-label={`Supprimer la séance du ${formatDate(i.date)} à ${i.start}`}>Supprimer</Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {form !== null && <ExamFormModal key={form === 'new' ? 'new' : form.id} subjects={active} exam={form === 'new' ? null : form} onSaved={setNotice} onClose={() => setForm(null)} />}
      {editing && <PlanItemModal key={editing.item.id} item={editing.item} exam={editing.exam} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer l’évaluation ?"
        message={toDelete ? `« ${toDelete.title} » et ses séances de révision prévues seront supprimées.` : ''}
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
