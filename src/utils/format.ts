const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/

/** Date ISO (avec ou sans heure) -> « 05/01/2026 ». Une date seule n'est pas décalée par le fuseau horaire. */
export function formatDate(dateString: string): string {
  const m = DATE_ONLY.exec(dateString)
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(dateString)
  if (Number.isNaN(d.getTime())) return dateString
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Nombre avec 2 décimales et virgule française ; « — » si absent. */
export function formatNote(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Nombre sans décimales inutiles (12 ou 12,5) ; « — » si absent. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
}

/** Écart signé : « +1,50 » / « −0,50 ». */
export function formatDelta(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${Math.abs(value).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** « 1 évaluation » / « 3 évaluations » / « 0 évaluation ». */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n > 1 ? many : one}`
}

/** « mardi 1 décembre » à partir de AAAA-MM-JJ. */
export function formatDay(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(d.getTime())) return date
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}
