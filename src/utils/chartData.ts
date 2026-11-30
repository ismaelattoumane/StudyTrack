export type ChartRow = Record<string, string | number | null>

/** Fusionne plusieurs séries (date, valeur) en lignes {date, [clé]: valeur} pour un graphique multi-courbes. */
export function mergeSeries(series: { key: string; points: { date: string; average: number }[] }[]): ChartRow[] {
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.date)))].sort()
  return dates.map((date) => {
    const row: ChartRow = { date }
    for (const s of series) {
      const point = s.points.find((p) => p.date === date)
      row[s.key] = point ? point.average : null
    }
    return row
  })
}
