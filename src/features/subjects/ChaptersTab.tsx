import { useState } from 'react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, ProgressBar, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import type { ChapterDeletionImpact } from '../../services/storage'
import { chapterProgress, progressPercent } from '../../services/calculations'
import type { Chapter, ChapterStatus, Notion, Subject } from '../../types'
import { CHAPTER_STATUS_LABELS, CHAPTER_STATUS_VARIANTS, optionsOf } from '../../utils/labels'
import { formatDate, plural } from '../../utils/format'
import { errorMessage } from '../../utils/forms'
import { ChapterFormModal } from './ChapterFormModal'
import { FlashcardsModal } from './FlashcardsModal'

interface Props {
  subject: Subject
  chapters: Chapter[]
  /** Notions de tous les chapitres de la matière. */
  notions: Notion[]
}

export function ChaptersTab({ subject, chapters, notions }: Props) {
  const { run } = useAppData()
  const [form, setForm] = useState<Chapter | 'new' | null>(null)
  const [statusFilter, setStatusFilter] = useState<ChapterStatus | ''>('')
  const [toDelete, setToDelete] = useState<{ chapter: Chapter; impact: ChapterDeletionImpact } | null>(null)
  const [cardsFor, setCardsFor] = useState<Chapter | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const progress = chapterProgress(chapters)
  const visible = chapters.filter((c) => statusFilter === '' || c.status === statusFilter)

  async function changeStatus(chapter: Chapter, status: ChapterStatus) {
    setActionError(await run(() => storage.updateChapter(chapter.id, { status })))
  }

  async function requestDelete(chapter: Chapter) {
    setActionError(null)
    try {
      setToDelete({ chapter, impact: await storage.getChapterImpact(chapter.id) })
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.chapter.id
    setToDelete(null)
    setActionError(await run(() => storage.deleteChapter(id)))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-xs">
          <Select
            label="Filtrer par statut"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ChapterStatus | '')}
            options={[{ value: '', label: 'Tous les statuts' }, ...optionsOf(CHAPTER_STATUS_LABELS)]}
          />
        </div>
        <Button onClick={() => setForm('new')}>Ajouter un chapitre</Button>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {chapters.length > 0 && (
        <Card>
          <ProgressBar value={progressPercent(chapters)} label="Chapitres terminés ou maîtrisés" />
          <p className="mt-3 text-sm text-text-secondary">
            {plural(progress.total, 'chapitre', 'chapitres')} · {progress.notStarted} non commencé{progress.notStarted > 1 ? 's' : ''} · {progress.inProgress} en cours · {progress.toReview} à revoir ·{' '}
            {progress.done} terminé{progress.done > 1 ? 's' : ''} · {progress.mastered} maîtrisé{progress.mastered > 1 ? 's' : ''}
          </p>
          <p className="mt-1 text-xs text-text-secondary">Un chapitre terminé n’est pas forcément maîtrisé : le statut « Maîtrisé » indique une connaissance solide.</p>
        </Card>
      )}

      {chapters.length === 0 ? (
        <Card>
          <EmptyState title="Aucun chapitre" description="Ajoutez les chapitres du programme pour suivre votre avancement." actionLabel="Ajouter un chapitre" onAction={() => setForm('new')} />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState title="Aucun chapitre avec ce statut" />
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((c) => {
            const chapterNotions = notions.filter((n) => n.chapterId === c.id)
            const mastered = chapterNotions.filter((n) => n.masteryLevel === 'mastered').length
            return (
              <li key={c.id}>
                <Card>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-medium">{c.title}</h3>
                      {c.description && <p className="mt-1 text-sm text-text-secondary">{c.description}</p>}
                      <p className="mt-1 text-xs text-text-secondary">
                        {plural(chapterNotions.length, 'notion', 'notions')}
                        {chapterNotions.length > 0 ? ` (${mastered} maîtrisée${mastered > 1 ? 's' : ''})` : ''}
                        {c.startDate ? ` · début ${formatDate(c.startDate)}` : ''}
                        {c.endDate ? ` · fin ${formatDate(c.endDate)}` : ''}
                      </p>
                    </div>
                    <Badge variant={CHAPTER_STATUS_VARIANTS[c.status]}>{CHAPTER_STATUS_LABELS[c.status]}</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <label className="text-sm text-text-secondary" htmlFor={`status-${c.id}`}>Statut</label>
                    <select
                      id={`status-${c.id}`}
                      value={c.status}
                      onChange={(e) => changeStatus(c, e.target.value as ChapterStatus)}
                      className="rounded-md border border-border bg-bg px-2 py-1 text-sm text-text focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none"
                    >
                      {optionsOf(CHAPTER_STATUS_LABELS).map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                    <Button size="sm" onClick={() => setCardsFor(c)} aria-label={`Fiches de ${c.title}`}>🃏 Fiches</Button>
                    <Button size="sm" variant="secondary" onClick={() => setForm(c)} aria-label={`Modifier ${c.title}`}>Modifier</Button>
                    <Button size="sm" variant="danger" onClick={() => requestDelete(c)} aria-label={`Supprimer ${c.title}`}>Supprimer</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {cardsFor && <FlashcardsModal key={cardsFor.id} subject={subject} chapter={cardsFor} notions={notions.filter((n) => n.chapterId === cardsFor.id)} onClose={() => setCardsFor(null)} />}
      {form !== null && <ChapterFormModal key={form === 'new' ? 'new' : form.id} subject={subject} chapter={form === 'new' ? null : form} onClose={() => setForm(null)} />}

      <ConfirmDialog
        open={toDelete !== null}
        title={toDelete ? `Supprimer le chapitre « ${toDelete.chapter.title} » ?` : ''}
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        message={
          toDelete && (
            <div className="space-y-2">
              <p>{plural(toDelete.impact.notions, 'notion sera supprimée', 'notions seront supprimées')} avec le chapitre.</p>
              {(toDelete.impact.evaluations > 0 || toDelete.impact.revisionSessions > 0) && (
                <p>
                  {plural(toDelete.impact.evaluations, 'évaluation', 'évaluations')} et {plural(toDelete.impact.revisionSessions, 'séance de révision', 'séances de révision')} sont conservées mais ne seront plus rattachées à un chapitre.
                </p>
              )}
            </div>
          )
        }
      />
    </div>
  )
}
