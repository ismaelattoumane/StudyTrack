import type { Chapter, Notion } from '../../types'
import type { PlannerData, UpcomingExam } from '../../types/planner'
import { dayDiff } from '../../services/planner'
import { regeneratePlan } from './planningActions'

/** Nombre de chapitres pris par défaut quand l'évaluation n'en précise aucun (ex. ajoutée par l'assistant). */
export const DEFAULT_CHAPTERS = 3

export interface AutoPlanResult {
  planner: PlannerData
  changed: boolean
}

export function isAutoPlanOn(planner: PlannerData): boolean {
  return planner.prefs.autoPlan !== false
}

/** Chapitres à réviser quand l'évaluation n'en a pas : les premiers de la matière qui ne sont pas encore finis. */
function defaultChapterIds(exam: UpcomingExam, chapters: Chapter[]): string[] {
  return chapters
    .filter((c) => c.subjectId === exam.subjectId && c.status !== 'mastered' && c.status !== 'done')
    .slice(0, DEFAULT_CHAPTERS)
    .map((c) => c.id)
}

/**
 * Planification automatique, rejouée à chaque ouverture de l'application :
 * 1. les séances passées non faites sont abandonnées (le temps manquant est replacé plus tard) ;
 * 2. toute évaluation à venir sans séance, ou dont une séance a été manquée, reçoit un nouveau plan ;
 * 3. les séances proposées sont acceptées d'office.
 * Idempotente : sans nouveauté, `changed` vaut false et rien n'est écrit.
 */
export function autoPlan(planner: PlannerData, chapters: Chapter[], notions: Notion[], now: { date: string; minutes: number }): AutoPlanResult {
  if (!isAutoPlanOn(planner)) return { planner, changed: false }

  const missed = planner.planItems.filter((i) => i.date < now.date && i.status !== 'done')
  const missedExams = new Set(missed.map((i) => i.examId))
  let next: PlannerData = { ...planner, planItems: planner.planItems.filter((i) => !(i.date < now.date && i.status !== 'done')) }

  const exams = [...planner.exams].filter((e) => (dayDiff(now.date, e.date) ?? 0) > 0).sort((a, b) => a.date.localeCompare(b.date))
  for (const exam of exams) {
    const has = next.planItems.some((i) => i.examId === exam.id)
    if (has && !missedExams.has(exam.id)) continue
    const chapterIds = exam.chapterIds.length > 0 ? exam.chapterIds : defaultChapterIds(exam, chapters)
    if (chapterIds.length === 0) continue
    next = regeneratePlan(next, { ...exam, chapterIds }, chapters, notions, now).planner
  }

  next = { ...next, planItems: next.planItems.map((i) => (i.status === 'proposed' ? { ...i, status: 'accepted' as const } : i)) }
  const changed = JSON.stringify(next.planItems) !== JSON.stringify(planner.planItems)
  return changed ? { planner: next, changed } : { planner, changed: false }
}
