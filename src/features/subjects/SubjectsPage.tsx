import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, LoadingState, ProgressBar, SubjectChip } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import type { SubjectDeletionImpact } from '../../services/storage'
import { gapToTarget, progressPercent, subjectAverages } from '../../services/calculations'
import type { Subject } from '../../types'
import { CATEGORY_LABELS } from '../../utils/labels'
import { formatNote, plural } from '../../utils/format'
import { errorMessage } from '../../utils/forms'
import { SubjectFormModal } from './SubjectFormModal'

export function SubjectsPage() {
  const { data, error, run } = useAppData()
  const [form, setForm] = useState<Subject | 'new' | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [toDelete, setToDelete] = useState<{ subject: Subject; impact: SubjectDeletionImpact } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  if (!data) return <LoadingState error={error} />

  const averages = new Map(subjectAverages(data.subjects, data.evaluations, { includeArchived: true }).map((a) => [a.subjectId, a.average]))
  const visible = data.subjects.filter((s) => showArchived || !s.isArchived)
  const archivedCount = data.subjects.filter((s) => s.isArchived).length

  async function requestDelete(subject: Subject) {
    setActionError(null)
    try {
      setToDelete({ subject, impact: await storage.getSubjectImpact(subject.id) })
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.subject.id
    setToDelete(null)
    const err = await run(() => storage.deleteSubject(id))
    setActionError(err)
  }

  async function toggleArchive(subject: Subject) {
    const err = await run(() => storage.updateSubject(subject.id, { isArchived: !subject.isArchived }))
    setActionError(err)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Matières</h1>
        <div className="flex items-center gap-4">
          {archivedCount > 0 && (
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
              Afficher les archivées ({archivedCount})
            </label>
          )}
          <Button onClick={() => setForm('new')}>Ajouter une matière</Button>
        </div>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            title={data.subjects.length === 0 ? 'Aucune matière' : 'Aucune matière active'}
            description={data.subjects.length === 0 ? 'Ajoutez votre première matière pour commencer.' : 'Toutes vos matières sont archivées.'}
            actionLabel="Ajouter une matière"
            onAction={() => setForm('new')}
          />
        </Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((s) => {
            const avg = averages.get(s.id) ?? null
            const gap = gapToTarget(avg, s.targetAverage)
            const progress = progressPercent(data.chapters.filter((c) => c.subjectId === s.id))
            return (
              <li key={s.id}>
                <Card className="h-full" accent={s.color}>
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/subjects/${s.id}`} className="rounded-full focus:outline-none focus:ring-2 focus:ring-accent" aria-label={`Ouvrir ${s.name}`}>
                      <SubjectChip name={s.name} color={s.color} className="text-base hover:opacity-90" />
                    </Link>
                    <div className="flex flex-wrap justify-end gap-1">
                      <Badge>{CATEGORY_LABELS[s.category]}</Badge>
                      {s.isArchived && <Badge variant="warning">Archivée</Badge>}
                    </div>
                  </div>
                  <p className="mt-4 text-4xl font-bold">
                    {formatNote(avg)} <span className="text-base font-normal text-text-secondary">/ 20</span>
                  </p>
                  <p className="mt-1 text-sm text-text-secondary">
                    {s.targetAverage === null
                      ? 'Pas d’objectif défini'
                      : gap === null
                        ? `Objectif : ${formatNote(s.targetAverage)}`
                        : gap > 0
                          ? `Objectif : ${formatNote(s.targetAverage)} (il manque ${formatNote(gap)} point${gap >= 2 ? 's' : ''})`
                          : `Objectif : ${formatNote(s.targetAverage)} (atteint)`}
                  </p>
                  <p className="mt-1 text-sm text-text-secondary">{plural(data.evaluations.filter((e) => e.subjectId === s.id).length, 'évaluation', 'évaluations')}</p>
                  <div className="mt-3">
                    <ProgressBar value={progress} label="Chapitres terminés" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setForm(s)}>Modifier</Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleArchive(s)}>{s.isArchived ? 'Désarchiver' : 'Archiver'}</Button>
                    <Button size="sm" variant="danger" onClick={() => requestDelete(s)}>Supprimer</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {form !== null && <SubjectFormModal key={form === 'new' ? 'new' : form.id} subject={form === 'new' ? null : form} onClose={() => setForm(null)} />}

      <ConfirmDialog
        open={toDelete !== null}
        title={toDelete ? `Supprimer « ${toDelete.subject.name} » ?` : ''}
        confirmLabel="Supprimer définitivement"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        message={
          toDelete && (
            <div className="space-y-2">
              <p>Cette action est irréversible. Seront supprimés avec la matière :</p>
              <ul className="list-disc pl-5">
                <li>{plural(toDelete.impact.evaluations, 'évaluation', 'évaluations')}</li>
                <li>{plural(toDelete.impact.chapters, 'chapitre', 'chapitres')}</li>
                <li>{plural(toDelete.impact.notions, 'notion', 'notions')}</li>
                <li>{plural(toDelete.impact.revisionSessions, 'séance de révision', 'séances de révision')}</li>
                <li>{plural(toDelete.impact.objectives, 'objectif', 'objectifs')}</li>
              </ul>
              <p>Pour conserver l’historique, vous pouvez plutôt archiver la matière.</p>
            </div>
          )
        }
      />
    </div>
  )
}
