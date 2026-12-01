import type { Evaluation, Period, Subject } from '../types'
import { generalAverage, roundTo, subjectAverage, validEvaluations, type GeneralMode } from './calculations'

// ---------- Périodes ----------

function startYear(schoolYear: string, fallback: number): number {
  const m = /(\d{4})/.exec(schoolYear)
  return m ? Number(m[1]) : fallback
}

/**
 * Périodes proposées par défaut. Les dates varient selon les établissements : à ajuster dans les paramètres.
 */
export function defaultPeriods(schoolYear: string, kind: 'trimestres' | 'semestres' = 'trimestres', fallbackYear = new Date().getFullYear()): Period[] {
  const y = startYear(schoolYear, fallbackYear)
  if (kind === 'semestres') {
    return [
      { id: 'p1', name: 'Semestre 1', start: `${y}-09-01`, end: `${y + 1}-01-31` },
      { id: 'p2', name: 'Semestre 2', start: `${y + 1}-02-01`, end: `${y + 1}-07-14` },
    ]
  }
  return [
    { id: 'p1', name: 'Trimestre 1', start: `${y}-09-01`, end: `${y}-12-04` },
    { id: 'p2', name: 'Trimestre 2', start: `${y}-12-05`, end: `${y + 1}-03-12` },
    { id: 'p3', name: 'Trimestre 3', start: `${y + 1}-03-13`, end: `${y + 1}-07-14` },
  ]
}

/** Message d'erreur si les périodes sont incohérentes (dates, chevauchement), null sinon. */
export function validatePeriods(periods: Period[]): string | null {
  if (periods.length === 0) return 'Ajoutez au moins une période'
  const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start))
  for (const p of sorted) {
    if (p.name.trim() === '') return 'Chaque période doit avoir un nom'
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.start) || !/^\d{4}-\d{2}-\d{2}$/.test(p.end)) return `Dates invalides pour « ${p.name} »`
    if (p.end < p.start) return `« ${p.name} » : la fin doit être après le début`
  }
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.start <= sorted[i - 1]!.end) return `« ${sorted[i - 1]!.name} » et « ${sorted[i]!.name} » se chevauchent`
  }
  return null
}

/** Périodes triées par date de début. */
export function sortedPeriods(periods: Period[]): Period[] {
  return [...periods].sort((a, b) => a.start.localeCompare(b.start))
}

/** Période qui contient la date, ou null. */
export function periodContaining(periods: Period[], date: string): Period | null {
  return sortedPeriods(periods).find((p) => date >= p.start && date <= p.end) ?? null
}

// ---------- Bulletin ----------

export interface ReportRow {
  subjectId: string
  name: string
  color: string
  average: number | null
  previous: number | null
  /** average - previous, null si l'une des deux manque. */
  delta: number | null
  evaluationCount: number
  targetAverage: number | null
  /** average - targetAverage (négatif = sous l'objectif). */
  gapToTarget: number | null
}

export interface ReportCard {
  period: Period
  previousPeriod: Period | null
  general: { average: number | null; previous: number | null; delta: number | null }
  rows: ReportRow[]
  best: ReportRow | null
  worst: ReportRow | null
  evaluationCount: number
}

function inPeriod(evaluations: Evaluation[], p: Period): Evaluation[] {
  return evaluations.filter((e) => e.date >= p.start && e.date <= p.end)
}

/**
 * Bulletin d'une période : moyenne de chaque matière, moyenne générale, et comparaison avec la période précédente.
 * Les matières archivées sont exclues.
 */
export function buildReportCard(
  subjects: Subject[],
  evaluations: Evaluation[],
  period: Period,
  previousPeriod: Period | null,
  mode: GeneralMode,
  weights?: Record<string, number>
): ReportCard {
  const active = subjects.filter((s) => !s.isArchived)
  const current = inPeriod(evaluations, period)
  const before = previousPeriod ? inPeriod(evaluations, previousPeriod) : []

  const rows: ReportRow[] = active.map((s) => {
    const mine = current.filter((e) => e.subjectId === s.id)
    const average = subjectAverage(mine)
    const previous = previousPeriod ? subjectAverage(before.filter((e) => e.subjectId === s.id)) : null
    return {
      subjectId: s.id,
      name: s.name,
      color: s.color,
      average,
      previous,
      delta: average !== null && previous !== null ? roundTo(average - previous, 10) : null,
      evaluationCount: validEvaluations(mine).length,
      targetAverage: s.targetAverage,
      gapToTarget: average !== null && s.targetAverage !== null ? roundTo(average - s.targetAverage, 10) : null,
    }
  })

  const generalOf = (evals: Evaluation[]) =>
    generalAverage(
      active.map((s) => ({ subjectId: s.id, average: subjectAverage(evals.filter((e) => e.subjectId === s.id)) })),
      mode,
      weights
    )
  const gAvg = generalOf(current)
  const gPrev = previousPeriod ? generalOf(before) : null

  const graded = rows.filter((r) => r.average !== null)
  const best = graded.length === 0 ? null : graded.reduce((a, b) => ((b.average as number) > (a.average as number) ? b : a))
  const worst = graded.length === 0 ? null : graded.reduce((a, b) => ((b.average as number) < (a.average as number) ? b : a))

  return {
    period,
    previousPeriod,
    general: { average: gAvg, previous: gPrev, delta: gAvg !== null && gPrev !== null ? roundTo(gAvg - gPrev, 10) : null },
    rows,
    // si une seule matière est notée, meilleure et plus faible coïncident : on ne présente alors pas de « plus faible »
    best,
    worst: graded.length > 1 ? worst : null,
    evaluationCount: validEvaluations(current).length,
  }
}
