import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDate, formatNote } from '../../utils/format'
import type { ChartRow } from '../../utils/chartData'
import { CHART, DASHES, tooltipStyles } from './chartTheme'

export interface TrendSeries {
  key: string
  name: string
  color: string
}

interface TrendChartProps {
  data: ChartRow[]
  series: TrendSeries[]
  /** Ligne horizontale d'objectif (sur 20). */
  target?: number | null
  ariaLabel: string
  height?: number
}

/** Courbes d'évolution sur 20, avec valeurs consultables en tableau sous le graphique. */
export function TrendChart({ data, series, target = null, ariaLabel, height = 260 }: TrendChartProps) {
  return (
    <div>
      <div role="img" aria-label={ariaLabel}>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" />
            <XAxis dataKey="date" stroke={CHART.axis} tickFormatter={(v: string) => formatDate(v)} />
            <YAxis stroke={CHART.axis} domain={[0, 20]} />
            <Tooltip {...tooltipStyles} labelFormatter={(v) => formatDate(String(v))} formatter={(v) => formatNote(typeof v === 'number' ? v : null)} />
            {series.length > 1 && <Legend />}
            {target !== null && <ReferenceLine y={target} stroke={CHART.warning} strokeDasharray="4 4" label={{ value: `Objectif ${formatNote(target)}`, fill: CHART.warning, position: 'insideTopRight' }} />}
            {series.map((s, i) => (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} strokeDasharray={DASHES[i % DASHES.length]} dot connectNulls />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm text-text-secondary">
        <summary className="cursor-pointer">Voir les valeurs</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="py-1 pr-4">Date</th>
                {series.map((s) => (
                  <th key={s.key} className="py-1 pr-4">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={String(row.date)} className="border-t border-border">
                  <td className="py-1 pr-4">{formatDate(String(row.date))}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1 pr-4">
                      {formatNote(typeof row[s.key] === 'number' ? (row[s.key] as number) : null)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
