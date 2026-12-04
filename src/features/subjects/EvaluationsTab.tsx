import { useState } from 'react'
import { Alert, Button, Card, ConfirmDialog, EmptyState, Input, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { classSummary, compareToClass, formatDiff } from '../../services/classComparison'
import { countedEvaluations, normalizeScore, subjectAverage, validEvaluations } from '../../services/calculations'
import type { Chapter, Evaluation, Subject } from '../../types'
import { EVALUATION_TYPE_LABELS, optionsOf } from '../../utils/labels'
import { formatDate, formatNote, formatNumber, plural } from '../../utils/format'
import { parseNumber } from '../../utils/forms'
import { EvaluationFormModal } from './EvaluationFormModal'
import { MistakeFormModal } from '../mistakes/MistakeFormModal'

interface Props {
  subject: Subject
  evaluations: Evaluation[]
  chapters: Chapter[]
}

const emptyFilters = { type: '', chapterId: '', from: '', to: '', minNote: '', maxNote: '', coefficient: '' }

export function EvaluationsTab({ subject, evaluations, chapters }: Props) {
  const { run } = useAppData()
  const [form, setForm] = useState<Evaluation | 'new' | null>(null)
  const [toDelete, setToDelete] = useState<Evaluation | null>(null)
  const [mistakeFor, setMistakeFor] = useState<Evaluation | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [filters, setFilters] = useState(emptyFilters)

  const chapterTitle = new Map(chapters.map((c) => [c.id, c.title]))
  const minNote = parseNumber(filters.minNote)
  const maxNote = parseNumber(filters.maxNote)
  const coef = parseNumber(filters.coefficient)
  const filtersActive = Object.values(filters).some((v) => v !== '')

  const filtered = evaluations
    .filter((e) => {
      if (filters.type && e.type !== filters.type) return false
      if (filters.chapterId === 'none' ? e.chapterId !== null : filters.chapterId && e.chapterId !== filters.chapterId) return false
      if (filters.from && e.date < filters.from) return false
      if (filters.to && e.date > filters.to) return false
      if (coef !== null && !Number.isNaN(coef) && e.coefficient !== coef) return false
      if ((minNote !== null && !Number.isNaN(minNote)) || (maxNote !== null && !Number.isNaN(maxNote))) {
        const n = e.score === null ? null : normalizeScore(e.score, e.maxScore)
        if (n === null) return false
        if (minNote !== null && !Number.isNaN(minNote) && n < minNote) return false
        if (maxNote !== null && !Number.isNaN(maxNote) && n > maxNote) return false
      }
      return true
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title))

  const countedIds = new Set(countedEvaluations(evaluations).map((e) => e.id))
  const countedTotal = countedIds.size
  const avgAll = subjectAverage(evaluations)
  const avgFiltered = subjectAverage(filtered)
  const vsClass = classSummary(evaluations)

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.id
    setToDelete(null)
    setActionError(await run(() => storage.deleteEvaluation(id)))
  }

  function setFilter(key: keyof typeof emptyFilters, value: string) {
    setFilters((f) => ({ ...f, [key]: value }))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">
          Moyenne de la matière : <strong className="text-text">{formatNote(avgAll)} / 20</strong> ({plural(countedTotal, 'évaluation comptée', 'évaluations comptées')} sur {evaluations.length})
        </p>
        <Button onClick={() => setForm('new')}>Ajouter une évaluation</Button>
      </div>

      {vsClass && (
        <p className={`rounded-xl border px-4 py-3 text-base font-semibold ${vsClass.level === 'above' ? 'border-success text-success' : vsClass.level === 'below' ? 'border-warning text-warning' : 'border-border'}`}>
          📊 {vsClass.level === 'near' ? 'Tu es dans la moyenne de la classe' : vsClass.level === 'above' ? `Tu es au-dessus de la classe (${formatDiff(vsClass.diff)} pt)` : `Tu es sous la moyenne de la classe (${formatDiff(vsClass.diff)} pt)`}
          <span className="ml-2 text-sm font-normal text-text-secondary">sur {plural(vsClass.count, 'note', 'notes')}</span>
        </p>
      )}

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {evaluations.length > 0 && (
        <Card>
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()} aria-label="Filtrer les évaluations">
            <Select label="Type" value={filters.type} onChange={(e) => setFilter('type', e.target.value)} options={[{ value: '', label: 'Tous' }, ...optionsOf(EVALUATION_TYPE_LABELS)]} />
            <Select
              label="Chapitre"
              value={filters.chapterId}
              onChange={(e) => setFilter('chapterId', e.target.value)}
              options={[{ value: '', label: 'Tous' }, { value: 'none', label: 'Sans chapitre' }, ...chapters.map((c) => ({ value: c.id, label: c.title }))]}
            />
            <Input label="Du" type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
            <Input label="Au" type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
            <Input label="Note min (sur 20)" inputMode="decimal" value={filters.minNote} onChange={(e) => setFilter('minNote', e.target.value)} />
            <Input label="Note max (sur 20)" inputMode="decimal" value={filters.maxNote} onChange={(e) => setFilter('maxNote', e.target.value)} />
            <Input label="Coefficient" inputMode="decimal" value={filters.coefficient} onChange={(e) => setFilter('coefficient', e.target.value)} />
            <div className="flex items-end">
              <Button type="button" variant="ghost" disabled={!filtersActive} onClick={() => setFilters(emptyFilters)}>Réinitialiser les filtres</Button>
            </div>
          </form>
        </Card>
      )}

      <Card padded={false}>
        {evaluations.length === 0 ? (
          <EmptyState title="Aucune évaluation" description="Ajoutez une première note pour calculer la moyenne de la matière." actionLabel="Ajouter une évaluation" onAction={() => setForm('new')} />
        ) : filtered.length === 0 ? (
          <EmptyState title="Aucune évaluation ne correspond aux filtres" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Évaluations de {subject.name}</caption>
              <thead>
                <tr className="text-left text-text-secondary">
                  <th scope="col" className="px-4 py-3">Évaluation</th>
                  <th scope="col" className="px-4 py-3">Date</th>
                  <th scope="col" className="px-4 py-3">Type</th>
                  <th scope="col" className="px-4 py-3">Chapitre</th>
                  <th scope="col" className="px-4 py-3">Note</th>
                  <th scope="col" className="px-4 py-3">Sur 20</th>
                  <th scope="col" className="px-4 py-3">Classe</th>
                  <th scope="col" className="px-4 py-3">Coef.</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => {
                  const n = e.score === null ? null : normalizeScore(e.score, e.maxScore)
                  return (
                    <tr key={e.id} className="border-t border-border align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium">{e.title}</div>
                        {e.optional && validEvaluations([e]).length > 0 && (
                          <div className={`text-xs font-semibold ${countedIds.has(e.id) ? 'text-success' : 'text-warning'}`}>
                            ⭐ Optionnelle · {countedIds.has(e.id) ? 'compte (fait monter la moyenne)' : 'ne compte pas (ne fait pas monter la moyenne)'}
                          </div>
                        )}
                        {e.comment && <div className="text-xs text-text-secondary">{e.comment}</div>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatDate(e.date)}</td>
                      <td className="px-4 py-3">{EVALUATION_TYPE_LABELS[e.type]}</td>
                      <td className="px-4 py-3">{e.chapterId ? (chapterTitle.get(e.chapterId) ?? '—') : '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{e.score === null ? <span className="text-text-secondary">Non notée</span> : `${formatNumber(e.score)} / ${formatNumber(e.maxScore)}`}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{formatNote(n)}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {e.classAverage == null ? (
                          <span className="text-text-secondary">—</span>
                        ) : (
                          <>
                            {formatNumber(e.classAverage)}
                            {(() => {
                              const c = compareToClass(e)
                              return c ? (
                                <span className={`ml-2 font-bold ${c.level === 'above' ? 'text-success' : c.level === 'below' ? 'text-warning' : 'text-text-secondary'}`}>
                                  {formatDiff(c.diff)}{c.extreme === 'best' ? ' 🏆' : ''}
                                </span>
                              ) : null
                            })()}
                            {e.classMin != null && e.classMax != null && <div className="text-xs text-text-secondary">{formatNumber(e.classMin)} – {formatNumber(e.classMax)}</div>}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3">{formatNumber(e.coefficient)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant={e.optional ? 'primary' : 'ghost'}
                            aria-pressed={e.optional === true}
                            aria-label={`${e.optional ? 'Rendre obligatoire' : 'Rendre optionnelle'} ${e.title}`}
                            onClick={async () => setActionError(await run(() => storage.updateEvaluation(e.id, { optional: !e.optional })))}
                          >
                            ⭐
                          </Button>
                          <Button size="sm" variant="ghost" aria-label={`Noter une erreur de ${e.title}`} onClick={() => setMistakeFor(e)}>📓</Button>
                          <Button size="sm" variant="secondary" onClick={() => setForm(e)} aria-label={`Modifier ${e.title}`}>Modifier</Button>
                          <Button size="sm" variant="danger" onClick={() => setToDelete(e)} aria-label={`Supprimer ${e.title}`}>Supprimer</Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {filtersActive && filtered.length > 0 && (
        <p className="text-sm text-text-secondary">
          Moyenne des {plural(filtered.length, 'évaluation affichée', 'évaluations affichées')} : <strong className="text-text">{formatNote(avgFiltered)} / 20</strong>
        </p>
      )}

      {form !== null && (
        <EvaluationFormModal key={form === 'new' ? 'new' : form.id} subject={subject} chapters={chapters} evaluation={form === 'new' ? null : form} onClose={() => setForm(null)} />
      )}

      {mistakeFor && (
        <MistakeFormModal key={mistakeFor.id} subjectId={subject.id} evaluationId={mistakeFor.id} chapterId={mistakeFor.chapterId} hint={`${mistakeFor.title} : `} onClose={() => setMistakeFor(null)} />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer l’évaluation ?"
        message={toDelete ? `« ${toDelete.title} » sera supprimée et la moyenne de la matière sera recalculée.` : ''}
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
