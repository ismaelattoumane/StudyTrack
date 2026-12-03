import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, Card, EmptyState, LoadingState, ProgressBar, Tabs } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { gapToTarget, progressPercent, requiredScore, subjectAverage } from '../../services/calculations'
import { CATEGORY_LABELS } from '../../utils/labels'
import { formatNote } from '../../utils/format'
import { readableTextColor } from '../../utils/colors'
import { EvaluationsTab } from './EvaluationsTab'
import { ChaptersTab } from './ChaptersTab'
import { NotionsTab } from './NotionsTab'
import { SubjectStatsTab } from './SubjectStatsTab'
import { SubjectFormModal } from './SubjectFormModal'

type TabId = 'notes' | 'chapters' | 'notions' | 'stats'

const TABS: { id: TabId; label: string }[] = [
  { id: 'notes', label: 'Notes' },
  { id: 'chapters', label: 'Chapitres' },
  { id: 'notions', label: 'Notions' },
  { id: 'stats', label: 'Statistiques' },
]

export function SubjectPage() {
  const { id } = useParams()
  const { data, error } = useAppData()
  const [tab, setTab] = useState<TabId>('notes')
  const [editing, setEditing] = useState(false)

  if (!data) return <LoadingState error={error} />

  const subject = data.subjects.find((s) => s.id === id)
  if (!subject) {
    return (
      <Card>
        <EmptyState title="Matière introuvable" description="Elle a peut-être été supprimée." />
        <p className="text-center">
          <Link to="/subjects" className="text-accent underline">Retour aux matières</Link>
        </p>
      </Card>
    )
  }

  const evaluations = data.evaluations.filter((e) => e.subjectId === subject.id)
  const chapters = data.chapters.filter((c) => c.subjectId === subject.id)
  const chapterIds = new Set(chapters.map((c) => c.id))
  const notions = data.notions.filter((n) => chapterIds.has(n.chapterId))

  const avg = subjectAverage(evaluations)
  const gap = gapToTarget(avg, subject.targetAverage)

  return (
    <div className="space-y-6">
      {subject.targetAverage !== null && avg !== null && gap !== null && gap > 0 && (
        <Card accent={subject.color}>
          <h2 className="font-bold">🎯 Pour atteindre {formatNote(subject.targetAverage)}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {[1, 2, 3].map((k) => {
              const r = requiredScore(evaluations, subject.targetAverage as number, (subject.defaultCoefficient ?? 1) * k)
              return (
                <li key={k} className="flex justify-between gap-3">
                  <span className="text-text-secondary">{k === 1 ? 'Au prochain devoir' : `Moyenne sur les ${k} prochains`}</span>
                  <strong className={r.status === 'impossible' ? 'text-error' : r.status === 'possible' ? '' : 'text-success'}>
                    {r.status === 'possible' && r.score !== null ? `${formatNote(r.score)} / 20` : r.status === 'impossible' ? 'hors de portée' : '✅'}
                  </strong>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      <div>
        <Link to="/subjects" className="text-sm text-text-secondary hover:text-text">← Toutes les matières</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 rounded-xl px-5 py-4" style={{ backgroundColor: subject.color, color: readableTextColor(subject.color) }}>
            <h1 className="text-3xl font-bold">{subject.name}</h1>
            <p className="mt-1 text-sm font-medium opacity-80">
              {CATEGORY_LABELS[subject.category]}
              {subject.isArchived ? ' · Archivée' : ''}
            </p>
          </div>
          <Button variant="secondary" onClick={() => setEditing(true)}>Modifier la matière</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card accent={subject.color}>
          <p className="text-sm text-text-secondary">Moyenne actuelle</p>
          <p className="text-3xl font-semibold">{formatNote(avg)} <span className="text-base font-normal text-text-secondary">/ 20</span></p>
        </Card>
        <Card accent={subject.color}>
          <p className="text-sm text-text-secondary">Objectif</p>
          <p className="text-3xl font-semibold">{subject.targetAverage === null ? '—' : formatNote(subject.targetAverage)}</p>
          <p className="text-xs text-text-secondary">
            {gap === null ? (subject.targetAverage === null ? 'Aucun objectif défini' : 'Pas encore de note') : gap > 0 ? `Il manque ${formatNote(gap)} point(s)` : 'Objectif atteint'}
          </p>
        </Card>
        <Card accent={subject.color}>
          <p className="text-sm text-text-secondary mb-2">Progression</p>
          <ProgressBar value={progressPercent(chapters)} label="Chapitres terminés" />
        </Card>
      </div>

      <div>
        <Tabs tabs={TABS} active={tab} onChange={setTab} ariaLabel="Sections de la matière" />
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="pt-4">
          {tab === 'notes' && <EvaluationsTab subject={subject} evaluations={evaluations} chapters={chapters} />}
          {tab === 'chapters' && <ChaptersTab subject={subject} chapters={chapters} notions={notions} />}
          {tab === 'notions' && <NotionsTab chapters={chapters} notions={notions} />}
          {tab === 'stats' && <SubjectStatsTab subject={subject} evaluations={evaluations} chapters={chapters} notions={notions} />}
        </div>
      </div>

      {editing && <SubjectFormModal subject={subject} onClose={() => setEditing(false)} />}
    </div>
  )
}
