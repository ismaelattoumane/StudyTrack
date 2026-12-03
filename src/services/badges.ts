import type { AppData } from '../app/providers/appDataContext'
import { normalizeScore } from './calculations'
import { compareToClass } from './classComparison'
import { computeStreak } from './streak'

export type MetricKey = 'streak' | 'minutes' | 'sessions' | 'evaluations' | 'bestScore' | 'aboveClass' | 'plansDone' | 'chaptersMastered'

interface BadgeDef {
  id: string
  emoji: string
  title: string
  /** Condition en quelques mots. */
  hint: string
  metric: MetricKey
  target: number
}

export const BADGES: BadgeDef[] = [
  { id: 'streak-3', emoji: '🔥', title: 'Étincelle', hint: '3 jours de révision d’affilée', metric: 'streak', target: 3 },
  { id: 'streak-7', emoji: '🔥', title: 'Flamme', hint: '7 jours d’affilée', metric: 'streak', target: 7 },
  { id: 'streak-14', emoji: '🌋', title: 'Brasier', hint: '14 jours d’affilée', metric: 'streak', target: 14 },
  { id: 'streak-30', emoji: '☄️', title: 'Inarrêtable', hint: '30 jours d’affilée', metric: 'streak', target: 30 },
  { id: 'sessions-1', emoji: '🌱', title: 'Premier pas', hint: '1 séance enregistrée', metric: 'sessions', target: 1 },
  { id: 'sessions-10', emoji: '📚', title: 'Studieux', hint: '10 séances', metric: 'sessions', target: 10 },
  { id: 'sessions-50', emoji: '🎓', title: 'Marathonien', hint: '50 séances', metric: 'sessions', target: 50 },
  { id: 'minutes-60', emoji: '⏱️', title: 'Une heure !', hint: '1 h de révision au total', metric: 'minutes', target: 60 },
  { id: 'minutes-600', emoji: '⏳', title: '10 heures', hint: '10 h de révision', metric: 'minutes', target: 600 },
  { id: 'minutes-3000', emoji: '🏔️', title: '50 heures', hint: '50 h de révision', metric: 'minutes', target: 3000 },
  { id: 'eval-1', emoji: '📝', title: 'Première note', hint: '1 note saisie', metric: 'evaluations', target: 1 },
  { id: 'eval-10', emoji: '🗂️', title: 'Carnet bien tenu', hint: '10 notes', metric: 'evaluations', target: 10 },
  { id: 'eval-30', emoji: '📒', title: 'Archiviste', hint: '30 notes', metric: 'evaluations', target: 30 },
  { id: 'score-15', emoji: '⭐', title: 'Belle note', hint: 'Une note ≥ 15/20', metric: 'bestScore', target: 15 },
  { id: 'score-18', emoji: '🌟', title: 'Excellence', hint: 'Une note ≥ 18/20', metric: 'bestScore', target: 18 },
  { id: 'class-1', emoji: '🏆', title: 'Au-dessus du lot', hint: '1 note au-dessus de la classe', metric: 'aboveClass', target: 1 },
  { id: 'class-5', emoji: '👑', title: 'Tête de classe', hint: '5 notes au-dessus de la classe', metric: 'aboveClass', target: 5 },
  { id: 'plans-5', emoji: '✅', title: 'Fidèle au planning', hint: '5 séances planifiées faites', metric: 'plansDone', target: 5 },
  { id: 'plans-25', emoji: '📆', title: 'Organisé', hint: '25 séances planifiées faites', metric: 'plansDone', target: 25 },
  { id: 'mastered-1', emoji: '🧠', title: 'Chapitre maîtrisé', hint: '1 chapitre maîtrisé', metric: 'chaptersMastered', target: 1 },
  { id: 'mastered-5', emoji: '🚀', title: 'Expert', hint: '5 chapitres maîtrisés', metric: 'chaptersMastered', target: 5 },
]

export interface BadgeState extends BadgeDef {
  value: number
  earned: boolean
  /** Avancement entre 0 et 1. */
  progress: number
}

export interface Level {
  level: number
  xp: number
  /** XP à atteindre pour le niveau suivant. */
  nextAt: number
  /** Avancement vers le niveau suivant, entre 0 et 1. */
  progress: number
}

export interface BadgeReport {
  badges: BadgeState[]
  earnedCount: number
  level: Level
  /** Badge non obtenu le plus proche (pour motiver), s'il y en a un. */
  next: BadgeState | null
}

const XP_STEP = 60

export function levelFor(xp: number): Level {
  const safe = Math.max(0, Math.floor(xp))
  const level = 1 + Math.floor(Math.sqrt(safe / XP_STEP))
  const from = XP_STEP * (level - 1) ** 2
  const nextAt = XP_STEP * level ** 2
  return { level, xp: safe, nextAt, progress: (safe - from) / (nextAt - from) }
}

export function computeMetrics(data: AppData, today: string): Record<MetricKey, number> & { xp: number } {
  const graded = data.evaluations.filter((e) => e.score !== null && e.score !== undefined)
  const minutes = data.revisionSessions.reduce((a, r) => a + (r.duration && r.duration > 0 ? r.duration : 0), 0)
  const sessions = data.revisionSessions.length
  const doneDates = [...data.revisionSessions.map((r) => r.date), ...data.planner.planItems.filter((i) => i.status === 'done').map((i) => i.date)]
  const plansDone = data.planner.planItems.filter((i) => i.status === 'done').length
  const chaptersMastered = data.chapters.filter((c) => c.status === 'mastered').length
  const bestScore = graded.reduce((m, e) => {
    const n = normalizeScore(e.score ?? 0, e.maxScore)
    return n === null ? m : Math.max(m, n)
  }, 0)
  const aboveClass = graded.filter((e) => compareToClass(e)?.level === 'above').length
  const metrics = {
    streak: computeStreak(doneDates, today).best,
    minutes,
    sessions,
    evaluations: graded.length,
    bestScore,
    aboveClass,
    plansDone,
    chaptersMastered,
  }
  const xp = minutes + 20 * sessions + 10 * graded.length + 30 * chaptersMastered + 15 * plansDone
  return { ...metrics, xp }
}

export function computeBadges(data: AppData, today: string): BadgeReport {
  const m = computeMetrics(data, today)
  const badges: BadgeState[] = BADGES.map((b) => {
    const value = m[b.metric]
    return { ...b, value, earned: value >= b.target, progress: Math.min(1, value / b.target) }
  })
  const pending = badges.filter((b) => !b.earned && b.value > 0).sort((a, b) => b.progress - a.progress)
  return { badges, earnedCount: badges.filter((b) => b.earned).length, level: levelFor(m.xp), next: pending[0] ?? null }
}
