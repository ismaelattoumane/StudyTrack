import type { Evaluation, Chapter, Notion, ChapterStatus, MasteryLevel } from '../types'

export function normalizeScore(score: number, maxScore: number): number {
  if (maxScore <= 0) throw new Error('maxScore must be positive')
  return (score / maxScore) * 20
}

export function subjectAverage(evaluations: Evaluation[]): number | null {
  const valid = evaluations.filter((e) => e.score !== null && e.coefficient > 0)
  if (valid.length === 0) return null
  const total = valid.reduce((s, e) => s + normalizeScore(e.score as number, e.maxScore) * e.coefficient, 0)
  const coeff = valid.reduce((s, e) => s + e.coefficient, 0)
  if (coeff <= 0) return null
  return total / coeff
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
    return total / withAvg.length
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
  return total / wsum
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
    if (prev === null || avg !== prev) rank = idx + 1
    result.push({ subjectId: it.subjectId, name: it.name, average: avg, category: it.category, rank })
    prev = avg
  })
  return result
}

export interface RequiredScoreResult {
  possible: boolean
  score: number | null
  reason?: string
}

export function requiredScore(
  evaluations: Evaluation[],
  target: number,
  newCoefficient: number,
  newMaxScore = 20
): RequiredScoreResult {
  if (newCoefficient <= 0) return { possible: false, score: null, reason: 'coefficient invalide' }
  const valid = evaluations.filter((e) => e.score !== null && e.coefficient > 0)
  const sumWeighted = valid.reduce((s, e) => s + normalizeScore(e.score as number, e.maxScore) * e.coefficient, 0)
  const sumCoeff = valid.reduce((s, e) => s + e.coefficient, 0)
  const neededNormalized = (target * (sumCoeff + newCoefficient) - sumWeighted) / newCoefficient
  const neededRaw = (neededNormalized / 20) * newMaxScore
  if (neededNormalized < 0) return { possible: true, score: 0, reason: 'déjà atteint' }
  if (neededNormalized > 20) return { possible: false, score: null, reason: 'impossible' }
  if (valid.length === 0 && evaluations.length === 0) return { possible: true, score: neededRaw }
  return { possible: true, score: neededRaw }
}

export function projectedAverage(
  evaluations: Evaluation[],
  nextScore: number,
  nextCoefficient: number,
  nextMaxScore = 20
): number | null {
  if (nextCoefficient <= 0) return null
  const valid = evaluations.filter((e) => e.score !== null && e.coefficient > 0)
  const sumWeighted = valid.reduce((s, e) => s + normalizeScore(e.score as number, e.maxScore) * e.coefficient, 0) + normalizeScore(nextScore, nextMaxScore) * nextCoefficient
  const coeff = valid.reduce((s, e) => s + e.coefficient, 0) + nextCoefficient
  if (coeff <= 0) return null
  return sumWeighted / coeff
}

export interface ChapterProgress {
  total: number
  studied: number
  done: number
  mastered: number
  toReview: number
  notStarted: number
}

export function chapterProgress(chapters: Chapter[]): ChapterProgress {
  const p: ChapterProgress = { total: chapters.length, studied: 0, done: 0, mastered: 0, toReview: 0, notStarted: 0 }
  for (const c of chapters) {
    if (c.status === 'in_progress' || c.status === 'to_review') p.studied++
    if (c.status === 'done' || c.status === 'mastered') p.done++
    if (c.status === 'mastered') p.mastered++
    if (c.status === 'to_review') p.toReview++
    if (c.status === 'not_started') p.notStarted++
  }
  return p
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

export function revisionPriority(input: { masteryLevel: string; daysSinceReview: number; difficulty: number }): number {
  const masteryWeight: Record<string, number> = { not_studied: 5, discovered: 4, learning: 3, acquired: 2, mastered: 1 }
  const m = masteryWeight[input.masteryLevel] ?? 3
  const recency = Math.min(input.daysSinceReview, 30) / 30
  const diff = Math.max(0, Math.min(5, input.difficulty)) / 5
  return m + recency * 2 + diff * 2
}
