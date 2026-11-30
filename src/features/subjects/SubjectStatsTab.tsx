import { Card, EmptyState, ProgressBar } from '../../components/ui'
import { GroupedBarChart } from '../../components/charts/GroupedBarChart'
import { TrendChart } from '../../components/charts/TrendChart'
import { RequiredScoreCalculator } from '../../components/forms/RequiredScoreCalculator'
import { averageEvolution, chapterProgress, gapToTarget, notionMastery, progressPercent, scoreDistribution, scoresByDate, subjectAverage } from '../../services/calculations'
import type { Chapter, Evaluation, Notion, Subject } from '../../types'
import { mergeSeries } from '../../utils/chartData'
import { formatDelta, formatNote } from '../../utils/format'
import { CHART } from '../../components/charts/chartTheme'

interface Props {
  subject: Subject
  evaluations: Evaluation[]
  chapters: Chapter[]
  notions: Notion[]
}

export function SubjectStatsTab({ subject, evaluations, chapters, notions }: Props) {
  const avg = subjectAverage(evaluations)
  const gap = gapToTarget(avg, subject.targetAverage)
  const evolution = averageEvolution(evaluations)
  const rows = mergeSeries([
    { key: 'average', points: evolution },
    { key: 'note', points: scoresByDate(evaluations) },
  ])
  const distribution = scoreDistribution(evaluations).map((b) => ({ name: b.label, count: b.count }))
  const hasNotes = evolution.length > 0
  const cp = chapterProgress(chapters)
  const nm = notionMastery(notions)

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-text-secondary">Moyenne actuelle</p>
          <p className="text-2xl font-semibold">{formatNote(avg)} <span className="text-sm font-normal text-text-secondary">/ 20</span></p>
        </Card>
        <Card>
          <p className="text-sm text-text-secondary">Objectif</p>
          <p className="text-2xl font-semibold">{subject.targetAverage === null ? '—' : formatNote(subject.targetAverage)}</p>
        </Card>
        <Card>
          <p className="text-sm text-text-secondary">Écart à l’objectif</p>
          <p className="text-2xl font-semibold">{gap === null ? '—' : formatDelta(-gap)}</p>
          <p className="text-xs text-text-secondary">
            {gap === null ? 'Il faut une moyenne et un objectif.' : gap > 0 ? `Il manque ${formatNote(gap)} point(s) pour atteindre l’objectif.` : 'Objectif atteint.'}
          </p>
        </Card>
      </div>

      <Card>
        <h3 className="font-medium mb-3">Évolution des notes et de la moyenne</h3>
        {hasNotes ? (
          <TrendChart
            data={rows}
            series={[
              { key: 'average', name: 'Moyenne cumulée', color: subject.color },
              { key: 'note', name: 'Note (sur 20)', color: CHART.warning },
            ]}
            target={subject.targetAverage}
            ariaLabel={`Évolution des notes et de la moyenne de ${subject.name}`}
          />
        ) : (
          <EmptyState title="Pas encore de notes" description="Le graphique apparaîtra dès la première évaluation notée." />
        )}
      </Card>

      <Card>
        <h3 className="font-medium mb-3">Répartition des résultats</h3>
        {hasNotes ? (
          <GroupedBarChart
            data={distribution}
            categoryKey="name"
            bars={[{ key: 'count', name: 'Nombre d’évaluations', color: CHART.accent }]}
            ariaLabel={`Répartition des notes sur 20 de ${subject.name} : ${distribution.map((d) => `${d.name} : ${d.count}`).join(', ')}`}
          />
        ) : (
          <EmptyState title="Pas encore de notes" />
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <h3 className="font-medium mb-3">Progression pédagogique</h3>
          <ProgressBar value={progressPercent(chapters)} label="Chapitres terminés ou maîtrisés" />
          <p className="mt-3 text-sm text-text-secondary">
            Chapitres : {cp.started} étudié(s) sur {cp.total}, {cp.finished} terminé(s), {cp.mastered} maîtrisé(s).
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            Notions : {nm.byLevel.acquired + nm.byLevel.mastered} acquise(s) ou maîtrisée(s) sur {nm.total}.
          </p>
        </Card>
        <Card>
          <h3 className="font-medium mb-1">Lecture</h3>
          <p className="text-sm text-text-secondary">
            Terminer un chapitre ne prouve pas qu’il est maîtrisé : croisez la progression avec vos notes et le niveau de maîtrise des notions.
          </p>
        </Card>
      </div>

      <RequiredScoreCalculator evaluations={evaluations} defaultTarget={subject.targetAverage} />
    </div>
  )
}
