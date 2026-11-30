import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Button, Card, EmptyState, LoadingState, ProgressBar, Tabs } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { gapToTarget, progressPercent, subjectAverage } from '../../services/calculations'
import { CATEGORY_LABELS } from '../../utils/labels'
import { formatNote } from '../../utils/format'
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
      <div>
        <Link to="/subjects" className="text-sm text-text-secondary hover:text-text">← Toutes les matières</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">
              <span className="inline-block w-3.5 h-3.5 rounded-full mr-2" style={{ backgroundColor: subject.color }} aria-hidden="true" />
              {subject.name}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge>{CATEGORY_LABELS[subject.category]}</Badge>
              {subject.isArchived && <Badge variant="warning">Archivée</Badge>}
            </div>
          </div>
          <Button variant="secondary" onClick={() => setEditing(true)}>Modifier la matière</Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-text-secondary">Moyenne actuelle</p>
          <p className="text-3xl font-semibold">{formatNote(avg)} <span className="text-base font-normal text-text-secondary">/ 20</span></p>
        </Card>
        <Card>
          <p className="text-sm text-text-secondary">Objectif</p>
          <p className="text-3xl font-semibold">{subject.targetAverage === null ? '—' : formatNote(subject.targetAverage)}</p>
          <p className="text-xs text-text-secondary">
            {gap === null ? (subject.targetAverage === null ? 'Aucun objectif défini' : 'Pas encore de note') : gap > 0 ? `Il manque ${formatNote(gap)} point(s)` : 'Objectif atteint'}
          </p>
        </Card>
        <Card>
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
