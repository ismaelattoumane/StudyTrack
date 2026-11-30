import { useState } from 'react'
import { Alert, Badge, Card, EmptyState, Input, LoadingState, Select } from '../../components/ui'
import { GroupedBarChart } from '../../components/charts/GroupedBarChart'
import { TrendChart } from '../../components/charts/TrendChart'
import { CHART } from '../../components/charts/chartTheme'
import { useAppData } from '../../hooks/useAppData'
import {
  averageEvolution,
  compareGeneralPeriods,
  comparePeriods,
  generalAverageEvolution,
  ranking,
  scoreDistribution,
  subjectAverages,
  subjectTrends,
} from '../../services/calculations'
import type { SubjectCategory } from '../../types'
import { mergeSeries } from '../../utils/chartData'
import { formatDelta, formatNote } from '../../utils/format'
import { CATEGORY_LABELS, optionsOf } from '../../utils/labels'
import { resolveSettings } from '../../utils/settings'

export function StatisticsPage() {
  const { data, error } = useAppData()
  const [scope, setScope] = useState('all')
  const [category, setCategory] = useState<SubjectCategory | ''>('')
  const [period, setPeriod] = useState({ aFrom: '', aTo: '', bFrom: '', bTo: '' })

  if (!data) return <LoadingState error={error} />

  const settings = resolveSettings(data.settings)
  const mode = settings.calculationPreferences.generalAverageMode
  const weights = settings.calculationPreferences.subjectWeights

  const active = data.subjects.filter((s) => !s.isArchived)
  const activeIds = new Set(active.map((s) => s.id))
  const activeEvaluations = data.evaluations.filter((e) => activeIds.has(e.subjectId))

  if (active.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">Statistiques</h1>
        <Card>
          <EmptyState title="Aucune donnée" description="Ajoutez des matières et des notes pour voir des statistiques." />
        </Card>
      </div>
    )
  }

  const selected = scope === 'all' ? null : (active.find((s) => s.id === scope) ?? null)
  const scopeEvaluations = selected ? activeEvaluations.filter((e) => e.subjectId === selected.id) : activeEvaluations

  const evolution = selected
    ? averageEvolution(scopeEvaluations)
    : generalAverageEvolution(active.map((s) => s.id), activeEvaluations, mode, weights)
  const evolutionRows = mergeSeries([{ key: 'avg', points: evolution }])

  const subjectSeries = active
    .map((s) => ({ subject: s, points: averageEvolution(activeEvaluations.filter((e) => e.subjectId === s.id)) }))
    .filter((x) => x.points.length > 0)
  const subjectRows = mergeSeries(subjectSeries.map((x) => ({ key: x.subject.id, points: x.points })))

  const items = subjectAverages(data.subjects, data.evaluations)
  const ranked = ranking(items, category || undefined)

  const distribution = scoreDistribution(scopeEvaluations).map((b) => ({ name: b.label, count: b.count }))
  const hasScores = distribution.some((d) => d.count > 0)

  const complete = period.aFrom && period.aTo && period.bFrom && period.bTo
  const invalidRange = Boolean(complete) && (period.aFrom > period.aTo || period.bFrom > period.bTo)
  const comparison =
    complete && !invalidRange
      ? selected
        ? comparePeriods(scopeEvaluations, { from: period.aFrom, to: period.aTo }, { from: period.bFrom, to: period.bTo })
        : compareGeneralPeriods(active.map((s) => s.id), activeEvaluations, { from: period.aFrom, to: period.aTo }, { from: period.bFrom, to: period.bTo }, mode, weights)
      : null

  const trends = subjectTrends(active, activeEvaluations)
  const scopeLabel = selected ? selected.name : 'Moyenne générale'

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Statistiques</h1>

      {trends.length > 0 && (
        <Card>
          <h2 className="font-medium">Tendances</h2>
          <p className="mt-1 text-sm text-text-secondary">Moyenne des deux dernières notes comparée aux précédentes (matières avec au moins 4 notes).</p>
          <ul className="mt-3 space-y-2 text-sm">
            {trends.map((t) => (
              <li key={t.subjectId} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                <span>{t.name}</span>
                <span className="flex items-center gap-2">
                  <Badge variant={t.direction === 'up' ? 'success' : t.direction === 'down' ? 'warning' : 'default'}>
                    {t.direction === 'up' ? 'En hausse' : t.direction === 'down' ? 'En baisse' : 'Stable'}
                  </Badge>
                  <span className="text-text-secondary">{formatDelta(t.delta)} pt</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <div className="max-w-sm">
          <Select
            label="Analyser"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            options={[{ value: 'all', label: 'Toutes les matières (moyenne générale)' }, ...active.map((s) => ({ value: s.id, label: s.name }))]}
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-medium mb-3">Évolution : {scopeLabel}</h2>
        {evolutionRows.length === 0 ? (
          <EmptyState title="Pas encore de notes" />
        ) : (
          <TrendChart
            data={evolutionRows}
            series={[{ key: 'avg', name: scopeLabel, color: selected ? selected.color : CHART.accent }]}
            target={selected ? selected.targetAverage : null}
            ariaLabel={`Évolution : ${scopeLabel}`}
          />
        )}
      </Card>

      {!selected && (
        <Card>
          <h2 className="font-medium mb-3">Évolution par matière</h2>
          {subjectRows.length === 0 ? (
            <EmptyState title="Pas encore de notes" />
          ) : (
            <TrendChart
              data={subjectRows}
              series={subjectSeries.map((x) => ({ key: x.subject.id, name: x.subject.name, color: x.subject.color }))}
              ariaLabel="Évolution de la moyenne de chaque matière"
              height={300}
            />
          )}
        </Card>
      )}

      <Card>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-medium">Classement des matières</h2>
          <div className="w-full sm:w-56">
            <Select label="Catégorie" value={category} onChange={(e) => setCategory(e.target.value as SubjectCategory | '')} options={[{ value: '', label: 'Toutes' }, ...optionsOf(CATEGORY_LABELS)]} />
          </div>
        </div>
        {ranked.length === 0 ? (
          <EmptyState title="Aucune matière classée" description="Seules les matières avec au moins une note comptent dans le classement." />
        ) : (
          <ol className="space-y-2 text-sm">
            {ranked.map((r) => (
              <li key={r.subjectId} className="flex items-center justify-between border-b border-border pb-2">
                <span>
                  <span className="inline-block w-6 text-text-secondary">{r.rank}.</span>
                  {r.name}
                  {ranked.filter((x) => x.rank === r.rank).length > 1 && <span className="ml-2 text-xs text-text-secondary">(ex æquo)</span>}
                </span>
                <span className="font-medium">{formatNote(r.average)} / 20</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card>
        <h2 className="font-medium mb-3">Répartition des résultats : {scopeLabel}</h2>
        {hasScores ? (
          <GroupedBarChart
            data={distribution}
            categoryKey="name"
            bars={[{ key: 'count', name: 'Nombre d’évaluations', color: CHART.accent }]}
            ariaLabel={`Répartition des notes sur 20 : ${distribution.map((d) => `${d.name} : ${d.count}`).join(', ')}`}
          />
        ) : (
          <EmptyState title="Pas encore de notes" />
        )}
      </Card>

      <Card>
        <h2 className="font-medium">Comparer deux périodes : {scopeLabel}</h2>
        <p className="mt-1 text-sm text-text-secondary">Renseignez les quatre dates : la moyenne est calculée uniquement avec les évaluations de chaque période.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="mb-2 text-sm font-medium">Période A</legend>
            <Input label="Du" type="date" value={period.aFrom} onChange={(e) => setPeriod({ ...period, aFrom: e.target.value })} />
            <Input label="Au" type="date" value={period.aTo} onChange={(e) => setPeriod({ ...period, aTo: e.target.value })} />
          </fieldset>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="mb-2 text-sm font-medium">Période B</legend>
            <Input label="Du" type="date" value={period.bFrom} onChange={(e) => setPeriod({ ...period, bFrom: e.target.value })} />
            <Input label="Au" type="date" value={period.bTo} onChange={(e) => setPeriod({ ...period, bTo: e.target.value })} />
          </fieldset>
        </div>
        <div className="mt-4" aria-live="polite">
          {invalidRange ? (
            <Alert tone="warning">Une date de fin précède sa date de début.</Alert>
          ) : comparison === null ? (
            <p className="text-sm text-text-secondary">Choisissez deux périodes pour les comparer.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-sm text-text-secondary">Période A</p>
                <p className="text-xl font-semibold">{comparison.a === null ? 'Pas de note' : `${formatNote(comparison.a)} / 20`}</p>
              </div>
              <div>
                <p className="text-sm text-text-secondary">Période B</p>
                <p className="text-xl font-semibold">{comparison.b === null ? 'Pas de note' : `${formatNote(comparison.b)} / 20`}</p>
              </div>
              <div>
                <p className="text-sm text-text-secondary">Évolution (B − A)</p>
                <p className="text-xl font-semibold">
                  {comparison.delta === null ? 'Comparaison impossible' : `${formatDelta(comparison.delta)} (${comparison.delta > 0 ? 'en hausse' : comparison.delta < 0 ? 'en baisse' : 'stable'})`}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
