import type { Chapter, Notion } from '../../types'
import type { PlanItem, PlannerData, UpcomingExam } from '../../types/planner'
import { proposePlan } from '../../services/planner'

/** Date du jour (locale) et minutes écoulées depuis minuit. */
export function currentMoment(): { date: string; minutes: number } {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, minutes: d.getHours() * 60 + d.getMinutes() }
}

export interface GenerateResult {
  planner: PlannerData
  warnings: string[]
}

/**
 * Remplace les séances « proposées » d'une évaluation par une nouvelle proposition.
 * Les séances acceptées ou faites sont conservées et comptent dans le temps déjà prévu.
 */
export function regeneratePlan(
  planner: PlannerData,
  exam: UpcomingExam,
  chapters: Chapter[],
  notions: Notion[],
  now: { date: string; minutes: number }
): GenerateResult {
  const kept = planner.planItems.filter((i) => i.examId !== exam.id || i.status !== 'proposed')
  const keep = kept.filter((i) => i.examId === exam.id)
  const proposal = proposePlan({
    exam,
    chapters,
    notions,
    schedule: planner.schedule,
    prefs: planner.prefs,
    occupied: kept,
    keep,
    today: now.date,
    nowMinutes: now.minutes,
    newId: () => crypto.randomUUID(),
  })
  return { planner: { ...planner, planItems: [...kept, ...proposal.items] }, warnings: proposal.warnings }
}

export function setItemStatus(planner: PlannerData, ids: string[], status: PlanItem['status']): PlannerData {
  const set = new Set(ids)
  return { ...planner, planItems: planner.planItems.map((i) => (set.has(i.id) ? { ...i, status } : i)) }
}

export function removeItem(planner: PlannerData, id: string): PlannerData {
  return { ...planner, planItems: planner.planItems.filter((i) => i.id !== id) }
}

export function removeExam(planner: PlannerData, examId: string): PlannerData {
  return { ...planner, exams: planner.exams.filter((e) => e.id !== examId), planItems: planner.planItems.filter((i) => i.examId !== examId) }
}
