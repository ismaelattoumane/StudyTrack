import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, LoadingState, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { daysBetween, notionsToReview, observedDifficulty, revisionPriority, totalRevisionMinutes } from '../../services/calculations'
import type { RevisionSession } from '../../types'
import { CHAPTER_STATUS_LABELS, MASTERY_LABELS, MASTERY_VARIANTS } from '../../utils/labels'
import { formatDate, plural } from '../../utils/format'
import { RevisionFormModal } from './RevisionFormModal'
import { RevisionTimer } from './RevisionTimer'

const THRESHOLDS = [
  { value: '7', label: 'plus de 7 jours' },
  { value: '14', label: 'plus de 14 jours' },
  { value: '30', label: 'plus de 30 jours' },
  { value: '60', label: 'plus de 60 jours' },
]

export function RevisionsPage() {
  const { data, error, run } = useAppData()
  const [today] = useState(() => new Date().toISOString())
  const [formOpen, setFormOpen] = useState(false)
  const [timerMinutes, setTimerMinutes] = useState<number | undefined>(undefined)
  const [toDelete, setToDelete] = useState<RevisionSession | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [historySubject, setHistorySubject] = useState('')
  const [threshold, setThreshold] = useState('30')

  if (!data) return <LoadingState error={error} />

  const active = data.subjects.filter((s) => !s.isArchived)
  const activeIds = new Set(active.map((s) => s.id))
  const chapters = data.chapters.filter((c) => activeIds.has(c.subjectId))
  const chapterById = new Map(data.chapters.map((c) => [c.id, c]))
  const subjectName = new Map(data.subjects.map((s) => [s.id, s.name]))
  const notions = data.notions.filter((n) => {
    const ch = chapterById.get(n.chapterId)
    return ch !== undefined && activeIds.has(ch.subjectId)
  })

  // Priorités : notions pas encore maîtrisées, de la plus urgente à la moins urgente.
  const sessionsByChapter = new Map<string, RevisionSession[]>()
  for (const s of data.revisionSessions) {
    if (s.chapterId) sessionsByChapter.set(s.chapterId, [...(sessionsByChapter.get(s.chapterId) ?? []), s])
  }
  const priorities = notions
    .filter((n) => n.masteryLevel !== 'mastered')
    .map((n) => ({
      notion: n,
      days: daysBetween(n.lastReviewedAt, today),
      score: revisionPriority({
        masteryLevel: n.masteryLevel,
        daysSinceReview: daysBetween(n.lastReviewedAt, today),
        difficulty: observedDifficulty(sessionsByChapter.get(n.chapterId) ?? []),
      }),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 15)

  const toReviewChapters = chapters.filter((c) => c.status === 'to_review')
  const stale = notionsToReview(notions, today, Number(threshold))

  const sessions = [...data.revisionSessions]
    .filter((s) => historySubject === '' || s.subjectId === historySubject)
    .sort((a, b) => b.date.localeCompare(a.date))
  const totalMinutes = totalRevisionMinutes(sessions)

  async function confirmDelete() {
    if (!toDelete) return
    const id = toDelete.id
    setToDelete(null)
    setActionError(await run(() => storage.deleteRevisionSession(id)))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Révisions</h1>
        <Button onClick={() => { setTimerMinutes(undefined); setFormOpen(true) }} disabled={active.length === 0}>Nouvelle séance</Button>
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}

      {active.length > 0 && (
        <RevisionTimer
          onFinished={(m) => {
            setTimerMinutes(m)
            setFormOpen(true)
          }}
        />
      )}

      {active.length === 0 && (
        <Card>
          <EmptyState title="Aucune matière" description="Ajoutez une matière, des chapitres et des notions pour organiser vos révisions." />
        </Card>
      )}

      <Card>
        <h2 className="font-medium">Priorités de révision</h2>
        <p className="mt-1 text-sm text-text-secondary">Classées selon le niveau de maîtrise, l’ancienneté de la dernière révision et les difficultés observées lors des séances.</p>
        {priorities.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">Aucune notion à réviser : toutes sont maîtrisées, ou vous n’en avez pas encore ajouté.</p>
        ) : (
          <ol className="mt-4 space-y-2 text-sm">
            {priorities.map(({ notion, days, score }) => {
              const ch = chapterById.get(notion.chapterId)
              return (
                <li key={notion.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <span>
                    <span className="font-medium">{notion.title}</span>
                    <span className="text-text-secondary">
                      {' '}· {ch ? ch.title : 'chapitre inconnu'}
                      {ch ? ` · ${subjectName.get(ch.subjectId) ?? '—'}` : ''} · {days === null ? 'jamais révisée' : `révisée il y a ${plural(Math.max(0, days), 'jour', 'jours')}`}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant={MASTERY_VARIANTS[notion.masteryLevel]}>{MASTERY_LABELS[notion.masteryLevel]}</Badge>
                    <span className="font-medium whitespace-nowrap">Priorité {Math.round(score)}/100</span>
                    {ch && <Link to={`/subjects/${ch.subjectId}`} className="text-accent underline">Ouvrir</Link>}
                  </span>
                </li>
              )
            })}
          </ol>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-medium mb-3">Chapitres à revoir</h2>
          {toReviewChapters.length === 0 ? (
            <p className="text-sm text-text-secondary">Aucun chapitre au statut « {CHAPTER_STATUS_LABELS.to_review} ».</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {toReviewChapters.map((c) => (
                <li key={c.id}>
                  <Link to={`/subjects/${c.subjectId}`} className="hover:underline">{c.title}</Link> <span className="text-text-secondary">· {subjectName.get(c.subjectId) ?? '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-medium">Notions non révisées depuis…</h2>
            <div className="w-full sm:w-44">
              <Select label="Ancienneté" value={threshold} onChange={(e) => setThreshold(e.target.value)} options={THRESHOLDS} />
            </div>
          </div>
          {stale.length === 0 ? (
            <p className="text-sm text-text-secondary">Aucune notion étudiée n’est restée {THRESHOLDS.find((t) => t.value === threshold)?.label ?? ''} sans révision.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {stale.map((n) => (
                <li key={n.id}>
                  {n.title} <span className="text-text-secondary">· {n.lastReviewedAt ? `dernière révision le ${formatDate(n.lastReviewedAt)}` : 'jamais révisée'}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-medium">Historique des séances</h2>
            <p className="text-sm text-text-secondary">
              {plural(sessions.length, 'séance', 'séances')} · {totalMinutes} min au total
            </p>
          </div>
          <div className="w-full sm:w-56">
            <Select label="Matière" value={historySubject} onChange={(e) => setHistorySubject(e.target.value)} options={[{ value: '', label: 'Toutes' }, ...data.subjects.map((s) => ({ value: s.id, label: s.name }))]} />
          </div>
        </div>
        {sessions.length === 0 ? (
          <EmptyState title="Aucune séance" description="Enregistrez vos séances de révision pour suivre votre progression." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Historique des séances de révision</caption>
              <thead>
                <tr className="text-left text-text-secondary">
                  <th scope="col" className="py-2 pr-4">Date</th>
                  <th scope="col" className="py-2 pr-4">Matière / chapitre</th>
                  <th scope="col" className="py-2 pr-4">Durée</th>
                  <th scope="col" className="py-2 pr-4">Maîtrise</th>
                  <th scope="col" className="py-2 pr-4"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id} className="border-t border-border align-top">
                    <td className="py-2 pr-4 whitespace-nowrap">{formatDate(s.date)}</td>
                    <td className="py-2 pr-4">
                      {subjectName.get(s.subjectId) ?? '—'}
                      {s.chapterId ? <span className="text-text-secondary"> · {chapterById.get(s.chapterId)?.title ?? '—'}</span> : null}
                      {s.comment && <div className="text-xs text-text-secondary">{s.comment}</div>}
                    </td>
                    <td className="py-2 pr-4 whitespace-nowrap">{s.duration ? `${s.duration} min` : '—'}</td>
                    <td className="py-2 pr-4">
                      {s.masteryBefore || s.masteryAfter ? `${s.masteryBefore ? MASTERY_LABELS[s.masteryBefore] : '?'} → ${s.masteryAfter ? MASTERY_LABELS[s.masteryAfter] : '?'}` : '—'}
                    </td>
                    <td className="py-2 pr-4">
                      <Button size="sm" variant="danger" onClick={() => setToDelete(s)} aria-label={`Supprimer la séance du ${formatDate(s.date)}`}>Supprimer</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {formOpen && (
        <RevisionFormModal
          key={timerMinutes ?? 'manual'}
          subjects={active}
          chapters={chapters}
          defaultDuration={timerMinutes}
          onClose={() => {
            setFormOpen(false)
            setTimerMinutes(undefined)
          }}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Supprimer la séance ?"
        message={toDelete ? `La séance du ${formatDate(toDelete.date)} sera supprimée de l’historique.` : ''}
        confirmLabel="Supprimer"
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
