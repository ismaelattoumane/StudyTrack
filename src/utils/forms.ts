import type { ZodError } from 'zod'

export type FieldErrors = Record<string, string>

/** Premier message d'erreur de chaque champ d'un schéma Zod. */
export function fieldErrors(error: ZodError): FieldErrors {
  const out: FieldErrors = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '_')
    if (!(key in out)) out[key] = issue.message
  }
  return out
}

/** '' -> null ; '12,5' -> 12.5 ; texte non numérique -> NaN (rejeté ensuite par le schéma). */
export function parseNumber(value: string): number | null {
  const t = value.trim().replace(',', '.')
  if (t === '') return null
  return Number(t)
}

export function emptyToNull(value: string): string | null {
  const t = value.trim()
  return t === '' ? null : t
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

/** Date du jour au format YYYY-MM-DD, dans le fuseau local. */
export function todayDate(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
