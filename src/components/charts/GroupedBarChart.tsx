import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CHART, tooltipStyles } from './chartTheme'

export interface BarSeries {
  key: string
  name: string
  color: string
}

interface GroupedBarChartProps {
  data: Record<string, string | number | null>[]
  /** Clé de l'axe horizontal (nom de la matière, tranche de notes…). */
  categoryKey: string
  bars: BarSeries[]
  domain?: [number, number]
  ariaLabel: string
  height?: number
}

export function GroupedBarChart({ data, categoryKey, bars, domain, ariaLabel, height = 240 }: GroupedBarChartProps) {
  return (
    <div role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" />
          <XAxis dataKey={categoryKey} stroke={CHART.axis} />
          <YAxis stroke={CHART.axis} {...(domain ? { domain } : { allowDecimals: false })} />
          <Tooltip {...tooltipStyles} cursor={{ fill: CHART.grid, opacity: 0.4 }} />
          {bars.length > 1 && <Legend />}
          {bars.map((b) => (
            <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} radius={[3, 3, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
