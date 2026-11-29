import type { Evaluation, Chapter, Notion, MasteryLevel, RevisionSession } from '../types'

function isFiniteNumber(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v) }

export function roundTo(value: number, decimals = 2): number {
  const f = Math.pow(10, decimals)
  return Math.round(value * f) / f
}

export function almostEqual(a: number, b: number, tol = 1e-9): boolean {
  return Math.abs(a - b) <= tol
}

export function validEvaluations(evals: Evaluation[]): Evaluation[] {
  return evals.filter((e) => isFiniteNumber(e.score) && (e.score as number) >= 0 && isFiniteNumber(e.maxScore) && e.maxScore > 0 && isFiniteNumber(e.coefficient) && e.coefficient > 0)
}

export function weightedTotals(evals: Evaluation[]): { sumWeighted: number; sumCoeff: number } {
  const valid = validEvaluations(evals)
  const sumWeighted = valid.reduce((s, e) => s + ((e.score as number) / e.maxScore) * 20 * e.coefficient, 0)
  const sumCoeff = valid.reduce((s, e) => s + e.coefficient, 0)
  return { sumWeighted, sumCoeff }
}

export function normalizeScore(score: number, maxScore: number): number {
  if (maxScore <= 0) throw new Error('maxScore must be positive')
  return (score / maxScore) * 20
}

export function subjectAverage(evaluations: Evaluation[]): number | null {
  const { sumWeighted, sumCoeff } = weightedTotals(evaluations)
  if (sumCoeff <= 0) return null
  return roundTo(sumWeighted / sumCoeff, 10)
}

export type GeneralMode = 'simple' | 'weighted'

export function generalAverage(
  averages: { subjectId: string; average: number | null }[],
  mode: GeneralMode,
  weights?: Record<string, number>
): number | null {
  const withAvg = averages.filter((a) => a.average !== null)
  if (withAvg.length === 0) return null
  if (mode === 'simple') {
    const total = withAvg.reduce((s, a) => s + (a.average as number), 0)
    return roundTo(total / withAvg.length, 10)
  }
  let total = 0
  let wsum = 0
  for (const a of withAvg) {
    const w = weights?.[a.subjectId] ?? 0
    if (w > 0) {
      total += (a.average as number) * w
      wsum += w
    }
  }
  if (wsum === 0) return null
  return roundTo(total / wsum, 10)
}

export interface RankedSubject {
  subjectId: string
  name: string
  average: number
  category?: string
  rank: number
}

export function ranking(
  items: { subjectId: string; name: string; average: number | null; category?: string }[],
  filterCategory?: string
): RankedSubject[] {
  const filtered = items.filter((i) => i.average !== null && (!filterCategory || i.category === filterCategory))
  const sorted = [...filtered].sort((a, b) => (b.average as number) - (a.average as number))
  const result: RankedSubject[] = []
  let rank = 0
  let prev: number | null = null
  sorted.forEach((it, idx) => {
    const avg = it.average as number
    if (prev === null || !almostEqual(avg, prev)) rank = idx + 1
    result.push({ subjectId: it.subjectId, name: it.name, average: roundTo(avg, 10), category: it.category, rank })
    prev = avg
  })
  return result
}

export interface RequiredScoreResult {
  status: 'reached' | 'possible' | 'impossible' | 'invalid' | 'no_data'
  score: number | null
}

export function requiredScore(
  evaluations: Evaluation[],
  target: number,
  newCoefficient: number,
  newMaxScore = 20
): RequiredScoreResult {
  if (!isFiniteNumber(target) || target < 0 || target > 20) return { status: 'invalid', score: null }
  if (!isFiniteNumber(newCoefficient) || newCoefficient <= 0) return { status: 'invalid', score: null }
  if (!isFiniteNumber(newMaxScore) || newMaxScore <= 0) return { status: 'invalid', score: null }
  const valid = validEvaluations(evaluations)
  if (valid.length === 0 && evaluations.length === 0) return { status: 'no_data', score: null }
  if (valid.length === 0) return { status: 'no_data', score: null }
  const { sumWeighted, sumCoeff } = weightedTotals(evaluations)
  const neededNormalized = (target * (sumCoeff + newCoefficient) - sumWeighted) / newCoefficient
  const neededRaw = (neededNormalized / 20) * newMaxScore
  if (neededNormalized <= 0) return { status: 'reached', score: roundTo(Math.max(0, neededRaw), 10) }
  if (neededNormalized > 20) return { status: 'impossible', score: null }
  return { status: 'possible', score: roundTo(neededRaw, 10) }
}

export function projectedAverage(
  evaluations: Evaluation[],
  nextScore: number,
  nextCoefficient: number,
  nextMaxScore = 20
): number | null {
  if (!isFiniteNumber(nextScore) || !isFiniteNumber(nextCoefficient) || nextCoefficient <= 0) return null
  if (!isFiniteNumber(nextMaxScore) || nextMaxScore <= 0) return null
  const { sumWeighted, sumCoeff } = weightedTotals(evaluations)
  const total = sumWeighted + (nextScore / nextMaxScore) * 20 * nextCoefficient
  const coeff = sumCoeff + nextCoefficient
  if (coeff <= 0) return null
  return roundTo(total / coeff, 10)
}

export interface ChapterProgress {
  notStarted: number
  inProgress: number
  toReview: number
  done: number
  mastered: number
  started: number
  finished: number
  total: number
}

export function chapterProgress(chapters: Chapter[]): ChapterProgress {
  const p: ChapterProgress = { notStarted: 0, inProgress: 0, toReview: 0, done: 0, mastered: 0, started: 0, finished: 0, total: chapters.length }
  for (const c of chapters) {
    if (c.status === 'not_started') p.notStarted++
    else if (c.status === 'in_progress') p.inProgress++
    else if (c.status === 'to_review') p.toReview++
    else if (c.status === 'done') p.done++
    else if (c.status === 'mastered') p.mastered++
  }
  p.started = p.total - p.notStarted
  p.finished = p.done + p.mastered
  return p
}

export function progressPercent(chapters: Chapter[]): number | null {
  if (chapters.length === 0) return null
  const p = chapterProgress(chapters)
  return roundTo((p.finished / p.total) * 100, 2)
}

export interface NotionMastery {
  total: number
  byLevel: Record<MasteryLevel, number>
}

export function notionMastery(notions: Notion[]): NotionMastery {
  const byLevel: Record<MasteryLevel, number> = { not_studied: 0, discovered: 0, learning: 0, acquired: 0, mastered: 0 }
  for (const n of notions) byLevel[n.masteryLevel]++
  return { total: notions.length, byLevel }
}

export function revisionPriority(input: { masteryLevel: MasteryLevel; daysSinceReview: number | null; difficulty: number }): number {
  const masteryWeight: Record<MasteryLevel, number> = { not_studied: 5, discovered: 4, learning: 3, acquired: 2, mastered: 1 }
  const m = masteryWeight[input.masteryLevel] ?? 3
  const days = input.daysSinceReview === null ? 30 : Math.max(0, input.daysSinceReview)
  const recency = Math.min(days, 30) / 30
  const diff = Math.max(0, Math.min(5, input.difficulty)) / 5
  const raw = (m + recency * 2 + diff * 2) / 9 * 100
  return Math.max(0, Math.min(100, roundTo(raw, 2)))
}

export function observedDifficulty(sessions: RevisionSession[]): number {
  if (sessions.length === 0) return 0
  let total = 0
  let count = 0
  for (const s of sessions) {
    if (s.masteryBefore && s.masteryAfter) {
      const order: MasteryLevel[] = ['not_studied', 'discovered', 'learning', 'acquired', 'mastered']
      const before = order.indexOf(s.masteryBefore)
      const after = order.indexOf(s.masteryAfter)
      const delta = after - before
      total += delta < 0 ? 3 : delta === 0 ? 2 : 1
      count++
    }
  }
  return count === 0 ? 0 : total / count
}

export function gapToTarget(average: number | null, target: number): number | null {
  if (average === null || !isFiniteNumber(target)) return null
  return roundTo(target - average, 10)
}

export function subjectsFarthestFromTarget(subjects: { name: string; average: number | null; targetAverage: number | null }[]): { name: string; gap: number }[] {
  return subjects
    .map((s) => ({ name: s.name, gap: s.average !== null && s.targetAverage !== null ? (s.targetAverage as number) - (s.average as number) : null }))
    .filter((x) => x.gap !== null)
    .sort((a, b) => (b.gap as number) - (a.gap as number))
    .map((x) => ({ name: x.name, gap: roundTo(x.gap as number, 10) }))
}

export function averageEvolution(evaluations: Evaluation[]): { date: string; average: number }[] {
  const sorted = [...evaluations].sort((a, b) => a.date.localeCompare(b.date))
  const result: { date: string; average: number }[] = []
  let cum: Evaluation[] = []
  for (const e of sorted) {
    cum = [...cum, e]
    const avg = subjectAverage(cum)
    if (avg !== null) result.push({ date: e.date, average: avg })
  }
  return result
}

export function averageForPeriod(evaluations: Evaluation[], from: string, to: string): number | null {
  const filtered = evaluations.filter((e) => e.date >= from && e.date <= to)
  return subjectAverage(filtered)
}

export function notionsToReview(notions: Notion[], referenceDate: string, thresholdDays: number): Notion[] {
  const ref = Date.parse(referenceDate)
  return notions.filter((n) => {
    if (!n.lastReviewedAt) return true
    const days = (ref - Date.parse(n.lastReviewedAt)) / (1000 * 60 * 60 * 24)
    return days >= thresholdDays
  })
}

export function acquiredNotions(notions: Notion[]): Notion[] {
  return notions.filter((n) => n.masteryLevel === 'acquired' || n.masteryLevel === 'mastered')
}
