import type { Evaluation } from '../types'
import { normalizeScore, roundTo } from './calculations'

export type ClassLevel = 'above' | 'near' | 'below'

export interface ClassComparison {
  /** Note de l'élève moins moyenne de la classe, ramenée sur 20. */
  diff: number
  level: ClassLevel
  /** Note égale ou supérieure à la meilleure de la classe / égale ou inférieure à la moins bonne. */
  extreme: 'best' | 'lowest' | null
}

/** Écart sous lequel on considère qu'on est « dans la moyenne » (points sur 20). */
export const NEAR_THRESHOLD = 0.5

const num = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

/** Compare une évaluation à la classe. null si la note ou la moyenne de classe manque. */
export function compareToClass(e: Pick<Evaluation, 'score' | 'maxScore' | 'classAverage' | 'classMax' | 'classMin'>): ClassComparison | null {
  if (!num(e.score) || !num(e.classAverage) || !(e.maxScore > 0)) return null
  const mine = normalizeScore(e.score, e.maxScore)
  const theirs = normalizeScore(e.classAverage, e.maxScore)
  if (mine === null || theirs === null) return null
  const diff = roundTo(mine - theirs, 100)
  const level: ClassLevel = Math.abs(diff) < NEAR_THRESHOLD ? 'near' : diff > 0 ? 'above' : 'below'
  let extreme: ClassComparison['extreme'] = null
  const lo = num(e.classMin) ? e.classMin : null
  const hi = num(e.classMax) ? e.classMax : null
  if (lo !== null && hi !== null && hi > lo) {
    if (e.score >= hi) extreme = 'best'
    else if (e.score <= lo) extreme = 'lowest'
  }
  return { diff, level, extreme }
}

export interface ClassSummary {
  /** Écart moyen (pondéré par les coefficients) en points sur 20. */
  diff: number
  level: ClassLevel
  count: number
}

/** Écart moyen à la classe sur les évaluations qui ont une note et une moyenne de classe. null s'il n'y en a aucune. */
export function classSummary(evaluations: Evaluation[]): ClassSummary | null {
  let sum = 0
  let weight = 0
  let count = 0
  for (const e of evaluations) {
    const c = compareToClass(e)
    if (!c) continue
    const w = e.coefficient > 0 ? e.coefficient : 1
    sum += c.diff * w
    weight += w
    count++
  }
  if (count === 0 || weight === 0) return null
  const diff = roundTo(sum / weight, 100)
  return { diff, level: Math.abs(diff) < NEAR_THRESHOLD ? 'near' : diff > 0 ? 'above' : 'below', count }
}

export function formatDiff(diff: number): string {
  const v = Math.abs(diff).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return diff > 0 ? `+${v}` : diff < 0 ? `−${v}` : '0'
}

/** Vérifie la cohérence des stats de classe saisies. Renvoie un message ou null. */
export function validateClassStats(s: { classAverage: number | null; classMax: number | null; classMin: number | null }, maxScore: number): string | null {
  const vals = [s.classAverage, s.classMax, s.classMin]
  if (vals.some((v) => v !== null && (Number.isNaN(v) || v < 0))) return 'Les stats de la classe doivent être des nombres positifs'
  if (vals.some((v) => v !== null && v > maxScore * 1.5)) return 'Une stat de classe dépasse largement le barème'
  if (s.classMin !== null && s.classMax !== null && s.classMin > s.classMax) return 'La pire note ne peut pas dépasser la meilleure'
  if (s.classAverage !== null && s.classMin !== null && s.classAverage < s.classMin) return 'La moyenne de classe ne peut pas être sous la pire note'
  if (s.classAverage !== null && s.classMax !== null && s.classAverage > s.classMax) return 'La moyenne de classe ne peut pas dépasser la meilleure note'
  return null
}
