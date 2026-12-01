import { useState } from 'react'
import { Badge, Button, Card, EmptyState, LoadingState, Select } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { buildReportCard, periodContaining } from '../../services/report'
import { formatDate, formatDelta, formatNote, plural } from '../../utils/format'
import { todayDate } from '../../utils/forms'
import { getPeriods, resolveSettings } from '../../utils/settings'

export function ReportPage() {
  const { data, error } = useAppData()
  const [today] = useState(() => todayDate())
  const [chosen, setChosen] = useState<string | null>(null)

  if (!data) return <LoadingState error={error} />

  const settings = resolveSettings(data.settings)
  const periods = getPeriods(settings)
  const active = data.subjects.filter((s) => !s.isArchived)
  const currentId = chosen ?? periodContaining(periods, today)?.id ?? periods[periods.length - 1]?.id ?? ''
  const index = periods.findIndex((p) => p.id === currentId)
  const period = index >= 0 ? periods[index]! : null
  const previous = index > 0 ? periods[index - 1]! : null

  if (active.length === 0 || period === null) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">Bulletin</h1>
        <Card>
          <EmptyState title="Pas encore de bulletin" description="Ajoutez des matières et des notes, et vérifiez les périodes dans les paramètres." />
        </Card>
      </div>
    )
  }

  const report = buildReportCard(active, data.evaluations, period, previous, settings.calculationPreferences.generalAverageMode, settings.calculationPreferences.subjectWeights)
  const deltaVariant = (d: number | null) => (d === null ? 'default' : d > 0 ? 'success' : d < 0 ? 'warning' : 'default')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Bulletin</h1>
          <p className="text-sm text-text-secondary">
            {period.name} · du {formatDate(period.start)} au {formatDate(period.end)} · année {settings.schoolYear}
          </p>
        </div>
        <div className="no-print flex flex-wrap items-end gap-3">
          <div className="w-56">
            <Select label="Période" value={period.id} onChange={(e) => setChosen(e.target.value)} options={periods.map((p) => ({ value: p.id, label: p.name }))} />
          </div>
          <Button variant="secondary" onClick={() => window.print()}>Imprimer / enregistrer en PDF</Button>
        </div>
      </div>

      <Card>
        <h2 className="font-medium">Moyenne générale</h2>
        {report.general.average === null ? (
          <p className="mt-2 text-sm text-text-secondary">Aucune note sur cette période.</p>
        ) : (
          <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
            <p className="text-4xl font-semibold">{formatNote(report.general.average)} <span className="text-lg text-text-secondary">/ 20</span></p>
            {previous && (
              <div>
                <Badge variant={deltaVariant(report.general.delta)}>{report.general.delta === null ? 'Pas de comparaison' : `${formatDelta(report.general.delta)} pt`}</Badge>
                <p className="mt-1 text-sm text-text-secondary">
                  par rapport à {previous.name}
                  {report.general.previous !== null ? ` (${formatNote(report.general.previous)})` : ''}
                </p>
              </div>
            )}
          </div>
        )}
        <p className="mt-3 text-sm text-text-secondary">
          {plural(report.evaluationCount, 'évaluation', 'évaluations')} sur la période
          {report.best ? ` · point fort : ${report.best.name} (${formatNote(report.best.average)})` : ''}
          {report.worst ? ` · point faible : ${report.worst.name} (${formatNote(report.worst.average)})` : ''}
        </p>
      </Card>

      <Card padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Moyennes par matière pour {period.name}</caption>
            <thead>
              <tr className="text-left text-text-secondary">
                <th scope="col" className="p-3">Matière</th>
                <th scope="col" className="p-3">Moyenne</th>
                <th scope="col" className="p-3">{previous ? previous.name : 'Précédente'}</th>
                <th scope="col" className="p-3">Évolution</th>
                <th scope="col" className="p-3">Notes</th>
                <th scope="col" className="p-3">Objectif</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r) => (
                <tr key={r.subjectId} className="border-t border-border">
                  <th scope="row" className="p-3 text-left font-medium">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ backgroundColor: r.color }} aria-hidden="true" />
                    {r.name}
                  </th>
                  <td className="p-3 whitespace-nowrap font-medium">{formatNote(r.average)}</td>
                  <td className="p-3 whitespace-nowrap text-text-secondary">{formatNote(r.previous)}</td>
                  <td className="p-3 whitespace-nowrap">{r.delta === null ? '—' : <Badge variant={deltaVariant(r.delta)}>{formatDelta(r.delta)}</Badge>}</td>
                  <td className="p-3">{r.evaluationCount}</td>
                  <td className="p-3 whitespace-nowrap text-text-secondary">
                    {r.targetAverage === null ? '—' : `${formatNote(r.targetAverage)}${r.gapToTarget === null ? '' : ` (${formatDelta(r.gapToTarget)})`}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-xs text-text-secondary">Moyennes calculées par l’application à partir de vos notes saisies : elles peuvent différer du bulletin officiel de l’établissement.</p>
    </div>
  )
}
