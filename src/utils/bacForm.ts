import type { BacProfile, CcComponent } from '../types/planner'
import { BAC_LINES } from '../services/bac'
import { parseNumber } from './forms'

/** État texte du formulaire Bac (une chaîne par champ, vide = pas de note). */
export interface BacFormState {
  examGrades: Record<string, string>
  premiereAverages: Record<string, string>
  terminaleOverrides: Record<string, string>
  coefficients: Record<string, string>
  mapping: Record<string, CcComponent | ''>
}

const toText = (v: number | null | undefined) => (typeof v === 'number' ? String(v).replace('.', ',') : '')

export function stateFromProfile(p: BacProfile): BacFormState {
  const pick = (rec: Record<string, number | null>) => Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, toText(v)]))
  return {
    examGrades: pick(p.examGrades),
    premiereAverages: pick(p.premiereAverages),
    terminaleOverrides: pick(p.terminaleOverrides),
    coefficients: Object.fromEntries(Object.entries(p.coefficientOverrides).map(([k, v]) => [k, toText(v)])),
    mapping: { ...p.subjectMapping },
  }
}

function parseGrades(texts: Record<string, string>, errors: Record<string, string>, prefix: string): Record<string, number | null> {
  const out: Record<string, number | null> = {}
  for (const [id, raw] of Object.entries(texts)) {
    const n = parseNumber(raw)
    if (n === null) continue
    if (Number.isNaN(n) || n < 0 || n > 20) errors[`${prefix}.${id}`] = 'Entrez une note entre 0 et 20'
    else out[id] = n
  }
  return out
}

/** Convertit le formulaire en profil. Les champs invalides sont ignorés dans le profil et listés dans `errors`. */
export function profileFromState(s: BacFormState): { profile: BacProfile; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const coefficientOverrides: Record<string, number> = {}
  for (const [id, raw] of Object.entries(s.coefficients)) {
    const n = parseNumber(raw)
    if (n === null) continue
    if (Number.isNaN(n) || n <= 0) errors[`coef.${id}`] = 'Le coefficient doit être supérieur à 0'
    else if (BAC_LINES.some((l) => l.id === id)) coefficientOverrides[id] = n
  }
  const subjectMapping: Record<string, CcComponent> = {}
  for (const [id, c] of Object.entries(s.mapping)) if (c !== '') subjectMapping[id] = c
  return {
    profile: {
      examGrades: parseGrades(s.examGrades, errors, 'exam'),
      premiereAverages: parseGrades(s.premiereAverages, errors, 'premiere'),
      terminaleOverrides: parseGrades(s.terminaleOverrides, errors, 'terminale'),
      subjectMapping,
      coefficientOverrides,
    },
    errors,
  }
}
