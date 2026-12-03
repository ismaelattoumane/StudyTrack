/**
 * Moteur de calcul de StudyTrack.
 *
 * Règle du cahier (5.2) : tous les calculs de moyennes, de classement,
 * d'objectifs et de progression vivent ici, jamais dans les composants.
 * Ce fichier ne dépend pas de React et ne lève pas d'exception sur des
 * données invalides : il renvoie `null` ou un statut explicite.
 */
import type { Evaluation, Chapter, Notion, MasteryLevel, RevisionSession, Objective, Subject } from '../types'

/** Poids d'une matière dans la moyenne générale pondérée quand aucun coefficient n'est défini. */
export const DEFAULT_SUBJECT_WEIGHT = 1

const EPSILON = 1e-9
const MASTERY_ORDER: MasteryLevel[] = ['not_studied', 'discovered', 'learning', 'acquired', 'mastered']

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

export function roundTo(value: number, decimals = 2): number {
  const f = Math.pow(10, decimals)
  return Math.round(value * f) / f
}

export function almostEqual(a: number, b: number, tol = EPSILON): boolean {
  return Math.abs(a - b) <= tol
}

/** Évaluations utilisables dans un calcul : note valide >= 0, barème > 0, coefficient > 0. */
export function validEvaluations(evals: Evaluation[]): Evaluation[] {
  return evals.filter(
    (e) =>
      isFiniteNumber(e.score) &&
      e.score >= 0 &&
      isFiniteNumber(e.maxScore) &&
      e.maxScore > 0 &&
      isFiniteNumber(e.coefficient) &&
      e.coefficient > 0
  )
}

/** Ramène une note sur 20. Renvoie null si la note ou le barème sont invalides. */
export function normalizeScore(score: number, maxScore: number): number | null {
  if (!isFiniteNumber(score) || !isFiniteNumber(maxScore) || maxScore <= 0) return null
  return (score / maxScore) * 20
}

/**
 * Évaluations qui comptent réellement : toutes les valides, sauf les « optionnelles » qui ne font pas monter la moyenne.
 * Les optionnelles sont ajoutées de la meilleure à la moins bonne ; chacune n'est gardée que si sa note (sur 20)
 * est strictement supérieure à la moyenne du moment (celle des évaluations normales + optionnelles déjà gardées).
 * S'il n'y a aucune évaluation normale, la meilleure optionnelle compte (rien à comparer).
 */
export function countedEvaluations(evals: Evaluation[]): Evaluation[] {
  const valid = validEvaluations(evals)
  const normal = valid.filter((e) => !e.optional)
  const optional = valid
    .filter((e) => e.optional)
    .sort((a, b) => (b.score as number) / b.maxScore - (a.score as number) / a.maxScore)
  const kept = [...normal]
  let sumW = 0
  let sumC = 0
  for (const e of normal) {
    sumW += ((e.score as number) / e.maxScore) * 20 * e.coefficient
    sumC += e.coefficient
  }
  for (const e of optional) {
    const n = ((e.score as number) / e.maxScore) * 20
    if (sumC === 0 || n > sumW / sumC + EPSILON) {
      kept.push(e)
      sumW += n * e.coefficient
      sumC += e.coefficient
    }
  }
  return kept
}

export function weightedTotals(evals: Evaluation[]): { sumWeighted: number; sumCoeff: number } {
  let sumWeighted = 0
  let sumCoeff = 0
  for (const e of countedEvaluations(evals)) {
    sumWeighted += ((e.score as number) / e.maxScore) * 20 * e.coefficient
    sumCoeff += e.coefficient
  }
  return { sumWeighted, sumCoeff }
}

/** Moyenne pondérée d'une matière sur 20, ou null s'il n'y a aucune note exploitable. */
export function subjectAverage(evaluations: Evaluation[]): number | null {
  const { sumWeighted, sumCoeff } = weightedTotals(evaluations)
  if (sumCoeff <= 0) return null
  return roundTo(sumWeighted / sumCoeff, 10)
}

export type GeneralMode = 'simple' | 'weighted'

/**
 * Moyenne générale.
 * - 'simple'   : chaque matière avec une moyenne a le même poids.
 * - 'weighted' : chaque matière a un coefficient global (`weights`). Une matière
 *   sans coefficient défini vaut DEFAULT_SUBJECT_WEIGHT (1) ; un coefficient
 *   explicite <= 0 ou invalide exclut la matière.
 * Les matières sans moyenne sont toujours ignorées.
 */
export function generalAverage(
  averages: { subjectId: string; average: number | null }[],
  mode: GeneralMode,
  weights?: Record<string, number>
): number | null {
  const withAvg = averages.filter((a) => a.average !== null && isFiniteNumber(a.average))
  if (withAvg.length === 0) return null
  if (mode === 'simple') {
    const total = withAvg.reduce((s, a) => s + (a.average as number), 0)
    return roundTo(total / withAvg.length, 10)
  }
  let total = 0
  let wsum = 0
  for (const a of withAvg) {
    const explicit = weights?.[a.subjectId]
    const w = explicit === undefined ? DEFAULT_SUBJECT_WEIGHT : explicit
    if (isFiniteNumber(w) && w > 0) {
      total += (a.average as number) * w
      wsum += w
    }
  }
  if (wsum === 0) return null
  return roundTo(total / wsum, 10)
}

export interface SubjectAverageItem {
  subjectId: string
  name: string
  average: number | null
  category: Subject['category']
  targetAverage: number | null
  color: string
}

/** Moyenne de chaque matière (les matières archivées sont exclues par défaut). */
export function subjectAverages(
  subjects: Subject[],
  evaluations: Evaluation[],
  options: { includeArchived?: boolean } = {}
): SubjectAverageItem[] {
  return subjects
    .filter((s) => options.includeArchived || !s.isArchived)
    .map((s) => ({
      subjectId: s.id,
      name: s.name,
      average: subjectAverage(evaluations.filter((e) => e.subjectId === s.id)),
      category: s.category,
      targetAverage: s.targetAverage,
      color: s.color,
    }))
}

export interface RankedSubject {
  subjectId: string
  name: string
  average: number
  category?: string
  rank: number
}

/** Classement décroissant, égalités au même rang (1, 1, 3), matières sans note exclues. */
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
  /**
   * - reached    : l'objectif est déjà atteint, même avec 0 au prochain devoir
   * - possible   : atteignable, `score` donne la note nécessaire (sur `newMaxScore`)
   * - impossible : il faudrait plus que la note maximale
   * - invalid    : paramètres invalides (objectif hors 0-20, coefficient ou barème <= 0)
   * - no_data    : aucune note exploitable, le calcul n'aurait pas de sens
   */
  status: 'reached' | 'possible' | 'impossible' | 'invalid' | 'no_data'
  score: number | null
}

/** Note nécessaire au prochain devoir pour atteindre `target` de moyenne sur 20. */
export function requiredScore(
  evaluations: Evaluation[],
  target: number,
  newCoefficient: number,
  newMaxScore = 20
): RequiredScoreResult {
  if (!isFiniteNumber(target) || target < 0 || target > 20) return { status: 'invalid', score: null }
  if (!isFiniteNumber(newCoefficient) || newCoefficient <= 0) return { status: 'invalid', score: null }
  if (!isFiniteNumber(newMaxScore) || newMaxScore <= 0) return { status: 'invalid', score: null }
  const { sumWeighted, sumCoeff } = weightedTotals(evaluations)
  if (sumCoeff <= 0) return { status: 'no_data', score: null }
  const neededNormalized = (target * (sumCoeff + newCoefficient) - sumWeighted) / newCoefficient
  if (neededNormalized <= EPSILON) return { status: 'reached', score: 0 }
  if (neededNormalized > 20 + EPSILON) return { status: 'impossible', score: null }
  const neededRaw = Math.min(newMaxScore, (neededNormalized / 20) * newMaxScore)
  return { status: 'possible', score: roundTo(neededRaw, 10) }
}

/** Moyenne projetée si l'on obtient `nextScore` (sur `nextMaxScore`) au prochain devoir. */
export function projectedAverage(
  evaluations: Evaluation[],
  nextScore: number,
  nextCoefficient: number,
  nextMaxScore = 20
): number | null {
  if (!isFiniteNumber(nextScore) || nextScore < 0) return null
  if (!isFiniteNumber(nextCoefficient) || nextCoefficient <= 0) return null
  if (!isFiniteNumber(nextMaxScore) || nextMaxScore <= 0) return null
  const { sumWeighted, sumCoeff } = weightedTotals(evaluations)
  const total = sumWeighted + (nextScore / nextMaxScore) * 20 * nextCoefficient
  const coeff = sumCoeff + nextCoefficient
  return roundTo(total / coeff, 10)
}

export interface ChapterProgress {
  /** Catégories exclusives : leur somme vaut `total`. */
  notStarted: number
  inProgress: number
  toReview: number
  /** Terminé mais pas encore maîtrisé. */
  done: number
  mastered: number
  /** Agrégats : started = total - notStarted ; finished = done + mastered. */
  started: number
  finished: number
  total: number
}

export function chapterProgress(chapters: Chapter[]): ChapterProgress {
  const p: ChapterProgress = {
    notStarted: 0,
    inProgress: 0,
    toReview: 0,
    done: 0,
    mastered: 0,
    started: 0,
    finished: 0,
    total: chapters.length,
  }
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

/** Part (0-100) de chapitres terminés ou maîtrisés, null s'il n'y a aucun chapitre. */
export function progressPercent(chapters: Chapter[]): number | null {
  if (chapters.length === 0) return null
  const p = chapterProgress(chapters)
  return roundTo((p.finished / p.total) * 100, 2)
}

/** Part (0-100) de chapitres au statut « maîtrisé », null s'il n'y a aucun chapitre. */
export function masteredPercent(chapters: Chapter[]): number | null {
  if (chapters.length === 0) return null
  const p = chapterProgress(chapters)
  return roundTo((p.mastered / p.total) * 100, 2)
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

/**
 * Priorité de révision entre 0 et 100 (100 = à revoir en premier).
 * - maîtrise : poids de 1 (maîtrisée) à 5 (non étudiée)
 * - ancienneté : 0 (révisé aujourd'hui) à 1 (30 jours ou plus, ou jamais révisé)
 * - difficulté observée : échelle 0 à 5 (voir observedDifficulty)
 */
export function revisionPriority(input: {
  masteryLevel: MasteryLevel
  daysSinceReview: number | null
  difficulty: number
}): number {
  const masteryWeight: Record<MasteryLevel, number> = { not_studied: 5, discovered: 4, learning: 3, acquired: 2, mastered: 1 }
  const m = masteryWeight[input.masteryLevel] ?? 3
  const days = input.daysSinceReview === null || !isFiniteNumber(input.daysSinceReview) ? 30 : Math.max(0, input.daysSinceReview)
  const recency = Math.min(days, 30) / 30
  const difficulty = isFiniteNumber(input.difficulty) ? input.difficulty : 0
  const diff = Math.max(0, Math.min(5, difficulty)) / 5
  const raw = ((m + recency * 2 + diff * 2) / 9) * 100
  return Math.max(0, Math.min(100, roundTo(raw, 2)))
}

/**
 * Difficulté observée sur une échelle de 0 à 5, déduite des séances de révision
 * (maîtrise avant / après). Par séance :
 *   recul de niveau                   -> 5
 *   aucun progrès, pas encore maîtrisé -> 3
 *   gain d'un niveau                  -> 1
 *   gain de 2 niveaux ou plus, ou déjà maîtrisé -> 0
 * Renvoie la moyenne des séances qui renseignent les deux niveaux, 0 si aucune.
 */
export function observedDifficulty(sessions: RevisionSession[]): number {
  let total = 0
  let count = 0
  for (const s of sessions) {
    if (!s.masteryBefore || !s.masteryAfter) continue
    const before = MASTERY_ORDER.indexOf(s.masteryBefore)
    const after = MASTERY_ORDER.indexOf(s.masteryAfter)
    if (before < 0 || after < 0) continue
    const delta = after - before
    let d: number
    if (delta < 0) d = 5
    else if (delta === 0) d = s.masteryAfter === 'mastered' ? 0 : 3
    else if (delta === 1) d = 1
    else d = 0
    total += d
    count++
  }
  return count === 0 ? 0 : roundTo(total / count, 10)
}

/** Durée totale (en minutes) des séances ; les séances sans durée comptent pour 0. */
export function totalRevisionMinutes(sessions: RevisionSession[]): number {
  return sessions.reduce((sum, s) => sum + (isFiniteNumber(s.duration) && s.duration > 0 ? s.duration : 0), 0)
}

/** Écart entre l'objectif et la moyenne (positif = il reste du chemin), null si inconnu. */
export function gapToTarget(average: number | null, target: number | null): number | null {
  if (average === null || target === null || !isFiniteNumber(average) || !isFiniteNumber(target)) return null
  return roundTo(target - average, 10)
}

/** Matières triées de la plus éloignée de son objectif à la plus proche. Sans moyenne ou sans objectif : exclues. */
export function subjectsFarthestFromTarget<T extends { average: number | null; targetAverage: number | null }>(
  subjects: T[]
): (T & { gap: number })[] {
  const out: (T & { gap: number })[] = []
  for (const s of subjects) {
    const gap = gapToTarget(s.average, s.targetAverage)
    if (gap !== null) out.push({ ...s, gap })
  }
  return out.sort((a, b) => b.gap - a.gap)
}

/** Matières prioritaires : celles dont la moyenne est sous l'objectif, de la plus éloignée à la plus proche. */
export function prioritySubjects<T extends { average: number | null; targetAverage: number | null }>(
  subjects: T[]
): (T & { gap: number })[] {
  return subjectsFarthestFromTarget(subjects).filter((s) => s.gap > EPSILON)
}

/** Évolution de la moyenne d'une matière : un point par date, moyenne cumulée jusqu'à cette date incluse. */
export function averageEvolution(evaluations: Evaluation[]): { date: string; average: number }[] {
  const sorted = [...validEvaluations(evaluations)].sort((a, b) => a.date.localeCompare(b.date))
  const result: { date: string; average: number }[] = []
  let cum: Evaluation[] = []
  for (let i = 0; i < sorted.length; i++) {
    cum = [...cum, sorted[i]]
    const isLastOfDate = i === sorted.length - 1 || sorted[i + 1].date !== sorted[i].date
    if (!isLastOfDate) continue
    const avg = subjectAverage(cum)
    if (avg !== null) result.push({ date: sorted[i].date, average: avg })
  }
  return result
}

/** Note moyenne (sur 20, sans coefficient) des évaluations de chaque date, pour tracer l'évolution des notes. */
export function scoresByDate(evaluations: Evaluation[]): { date: string; average: number }[] {
  const byDate = new Map<string, number[]>()
  for (const e of validEvaluations(evaluations)) {
    const n = normalizeScore(e.score as number, e.maxScore) as number
    byDate.set(e.date, [...(byDate.get(e.date) ?? []), n])
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, notes]) => ({ date, average: roundTo(notes.reduce((s, n) => s + n, 0) / notes.length, 10) }))
}

/** Évolution de la moyenne générale : un point par date où une note valide existe. */
export function generalAverageEvolution(
  subjectIds: string[],
  evaluations: Evaluation[],
  mode: GeneralMode,
  weights?: Record<string, number>
): { date: string; average: number }[] {
  const ids = new Set(subjectIds)
  const valid = validEvaluations(evaluations).filter((e) => ids.has(e.subjectId))
  const dates = [...new Set(valid.map((e) => e.date))].sort()
  const result: { date: string; average: number }[] = []
  for (const date of dates) {
    const averages = subjectIds.map((subjectId) => ({
      subjectId,
      average: subjectAverage(valid.filter((e) => e.subjectId === subjectId && e.date <= date)),
    }))
    const avg = generalAverage(averages, mode, weights)
    if (avg !== null) result.push({ date, average: avg })
  }
  return result
}

/** Moyenne des évaluations dont la date est comprise entre `from` et `to` (bornes incluses). */
export function averageForPeriod(evaluations: Evaluation[], from: string, to: string): number | null {
  return subjectAverage(evaluations.filter((e) => e.date >= from && e.date <= to))
}

export interface PeriodComparison {
  a: number | null
  b: number | null
  /** b - a, null si l'une des deux périodes n'a pas de moyenne. */
  delta: number | null
}

export function comparePeriods(
  evaluations: Evaluation[],
  periodA: { from: string; to: string },
  periodB: { from: string; to: string }
): PeriodComparison {
  const a = averageForPeriod(evaluations, periodA.from, periodA.to)
  const b = averageForPeriod(evaluations, periodB.from, periodB.to)
  return { a, b, delta: a === null || b === null ? null : roundTo(b - a, 10) }
}

/** Moyenne générale d'une période : moyenne de chaque matière sur la période, puis combinaison selon le mode. */
export function generalAverageForPeriod(
  subjectIds: string[],
  evaluations: Evaluation[],
  from: string,
  to: string,
  mode: GeneralMode,
  weights?: Record<string, number>
): number | null {
  const inPeriod = evaluations.filter((e) => e.date >= from && e.date <= to)
  return generalAverage(
    subjectIds.map((subjectId) => ({ subjectId, average: subjectAverage(inPeriod.filter((e) => e.subjectId === subjectId)) })),
    mode,
    weights
  )
}

export function compareGeneralPeriods(
  subjectIds: string[],
  evaluations: Evaluation[],
  periodA: { from: string; to: string },
  periodB: { from: string; to: string },
  mode: GeneralMode,
  weights?: Record<string, number>
): PeriodComparison {
  const a = generalAverageForPeriod(subjectIds, evaluations, periodA.from, periodA.to, mode, weights)
  const b = generalAverageForPeriod(subjectIds, evaluations, periodB.from, periodB.to, mode, weights)
  return { a, b, delta: a === null || b === null ? null : roundTo(b - a, 10) }
}

export interface ScoreBucket {
  label: string
  min: number
  max: number
  count: number
}

/** Répartition des notes (normalisées sur 20) en `buckets` tranches égales. Une note de 20 ou plus va dans la dernière tranche. */
export function scoreDistribution(evaluations: Evaluation[], buckets = 5): ScoreBucket[] {
  const n = Math.max(1, Math.floor(buckets))
  const width = 20 / n
  const result: ScoreBucket[] = []
  for (let i = 0; i < n; i++) {
    const min = roundTo(i * width, 2)
    const max = roundTo((i + 1) * width, 2)
    result.push({ label: `${min}–${max}`, min, max, count: 0 })
  }
  for (const e of validEvaluations(evaluations)) {
    const norm = (normalizeScore(e.score as number, e.maxScore) as number)
    const idx = Math.min(n - 1, Math.max(0, Math.floor(norm / width + EPSILON)))
    result[idx].count++
  }
  return result
}

/**
 * Notions à revoir : déjà étudiées (niveau différent de « non étudiée ») et dont la
 * dernière révision remonte à `thresholdDays` jours ou plus. Une notion étudiée mais
 * jamais révisée (ou avec une date invalide) est incluse.
 */
export function notionsToReview(notions: Notion[], referenceDate: string, thresholdDays: number): Notion[] {
  const ref = Date.parse(referenceDate)
  return notions.filter((n) => {
    if (n.masteryLevel === 'not_studied') return false
    if (!n.lastReviewedAt) return true
    const last = Date.parse(n.lastReviewedAt)
    if (Number.isNaN(last) || Number.isNaN(ref)) return true
    const days = (ref - last) / (1000 * 60 * 60 * 24)
    return days >= thresholdDays
  })
}

/** Notions acquises ou maîtrisées. */
export function acquiredNotions(notions: Notion[]): Notion[] {
  return notions.filter((n) => n.masteryLevel === 'acquired' || n.masteryLevel === 'mastered')
}

/** Nombre de jours entiers entre une date ISO et une date de référence (null si invalide ou absente). */
export function daysBetween(fromIso: string | null, referenceIso: string): number | null {
  if (!fromIso) return null
  const a = Date.parse(fromIso)
  const b = Date.parse(referenceIso)
  if (Number.isNaN(a) || Number.isNaN(b)) return null
  return Math.floor((b - a) / (1000 * 60 * 60 * 24))
}

export interface ObjectiveContext {
  subjects: Subject[]
  evaluations: Evaluation[]
  chapters: Chapter[]
  mode: GeneralMode
  weights?: Record<string, number>
}

export interface ObjectiveStatus {
  current: number | null
  target: number
  /** target - current, null si la valeur actuelle est inconnue. */
  gap: number | null
  /** Avancement vers la cible, entre 0 et 100 (null si la valeur actuelle est inconnue ou la cible nulle). */
  progress: number | null
  reached: boolean
}

/**
 * Valeur actuelle d'un objectif :
 * - general_average / subject_average : moyenne sur 20 (cible sur 20)
 * - chapter_mastery : % de chapitres maîtrisés (cible en %)
 * - progression : % de chapitres terminés ou maîtrisés (cible en %)
 * Pour les deux derniers, `subjectId` restreint le calcul à une matière.
 */
export function objectiveStatus(objective: Objective, ctx: ObjectiveContext): ObjectiveStatus {
  let current: number | null = null
  switch (objective.type) {
    case 'general_average':
      current = generalAverage(
        subjectAverages(ctx.subjects, ctx.evaluations).map((s) => ({ subjectId: s.subjectId, average: s.average })),
        ctx.mode,
        ctx.weights
      )
      break
    case 'subject_average':
      current = objective.subjectId
        ? subjectAverage(ctx.evaluations.filter((e) => e.subjectId === objective.subjectId))
        : null
      break
    case 'chapter_mastery':
      current = masteredPercent(objective.subjectId ? ctx.chapters.filter((c) => c.subjectId === objective.subjectId) : ctx.chapters)
      break
    case 'progression':
      current = progressPercent(objective.subjectId ? ctx.chapters.filter((c) => c.subjectId === objective.subjectId) : ctx.chapters)
      break
  }
  const gap = current === null ? null : roundTo(objective.targetValue - current, 10)
  const progress =
    current === null || !(objective.targetValue > 0) ? null : roundTo(Math.max(0, Math.min(100, (current / objective.targetValue) * 100)), 2)
  return {
    current,
    target: objective.targetValue,
    gap,
    progress,
    reached: current !== null && (current >= objective.targetValue || almostEqual(current, objective.targetValue)),
  }
}

// ---------- Tendances ----------

export type TrendDirection = 'up' | 'down' | 'stable'

export interface SubjectTrend {
  subjectId: string
  name: string
  direction: TrendDirection
  /** Moyenne des 2 dernières notes moins moyenne des précédentes (sur 20). */
  delta: number
}

/** Seuil (en points sur 20) au-delà duquel une évolution compte comme hausse ou baisse. */
export const TREND_THRESHOLD = 1
/** Nombre minimal de notes pour parler de tendance. */
export const TREND_MIN_EVALUATIONS = 4

/**
 * Tendance par matière : moyenne des 2 dernières notes (par date) comparée à celle des notes précédentes.
 * Les matières avec moins de TREND_MIN_EVALUATIONS notes valides sont ignorées.
 */
export function subjectTrends(subjects: Subject[], evaluations: Evaluation[]): SubjectTrend[] {
  const out: SubjectTrend[] = []
  for (const s of subjects) {
    if (s.isArchived) continue
    const scores = validEvaluations(evaluations.filter((e) => e.subjectId === s.id))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
      .map((e) => normalizeScore(e.score as number, e.maxScore))
      .filter((v): v is number => v !== null)
    if (scores.length < TREND_MIN_EVALUATIONS) continue
    const recent = scores.slice(-2)
    const before = scores.slice(0, -2)
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    const delta = roundTo(mean(recent) - mean(before), 2)
    const direction: TrendDirection = delta >= TREND_THRESHOLD - 1e-9 ? 'up' : delta <= -TREND_THRESHOLD + 1e-9 ? 'down' : 'stable'
    out.push({ subjectId: s.id, name: s.name, direction, delta })
  }
  return out
}
