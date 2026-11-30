import { describe, it, expect } from 'vitest'
import { regeneratePlan, removeExam, setItemStatus } from '../features/planning/planningActions'
import { emptyPlanner, checkItemPlacement } from '../services/planner'
import type { Chapter, Notion } from '../types'

const T = '2026-09-01T00:00:00Z'
const chapters: Chapter[] = [{ id: 'c1', subjectId: 's1', title: 'Suites', description: null, status: 'not_started', startDate: null, endDate: null, createdAt: T, updatedAt: T }]
const notions: Notion[] = Array.from({ length: 4 }, (_, i) => ({ id: `n${i}`, chapterId: 'c1', title: `n${i}`, description: null, masteryLevel: 'not_studied' as const, lastReviewedAt: null, comment: null }))
const exam = { id: 'x1', subjectId: 's1', title: 'DS', date: '2026-12-10', chapterIds: ['c1'], notionIds: [] }
const now = { date: '2026-12-01', minutes: 8 * 60 }

describe('planningActions', () => {
  it('génère des séances proposées pour l’évaluation', () => {
    const p = emptyPlanner()
    p.exams = [exam]
    const { planner, warnings } = regeneratePlan(p, exam, chapters, notions, now)
    expect(planner.planItems.length).toBeGreaterThan(0)
    expect(planner.planItems.every((i) => i.status === 'proposed' && i.examId === 'x1')).toBe(true)
    expect(warnings).toEqual([])
  })

  it('régénérer conserve les séances acceptées et remplace les proposées', () => {
    const p = emptyPlanner()
    p.exams = [exam]
    const first = regeneratePlan(p, exam, chapters, notions, now).planner
    const acceptedId = first.planItems[0]!.id
    const accepted = setItemStatus(first, [acceptedId], 'accepted')
    const again = regeneratePlan(accepted, exam, chapters, notions, now).planner
    expect(again.planItems.find((i) => i.id === acceptedId)?.status).toBe('accepted')
    // aucune séance ne se chevauche
    for (const i of again.planItems) expect(checkItemPlacement(i, p.schedule, again.planItems, exam.date)).toBeNull()
    // les anciennes propositions ont été remplacées
    const oldProposed = first.planItems.filter((i) => i.id !== acceptedId).map((i) => i.id)
    expect(again.planItems.some((i) => oldProposed.includes(i.id))).toBe(false)
  })

  it('supprimer une évaluation supprime ses séances', () => {
    const p = emptyPlanner()
    p.exams = [exam]
    const withPlan = regeneratePlan(p, exam, chapters, notions, now).planner
    const cleaned = removeExam(withPlan, 'x1')
    expect(cleaned.exams).toEqual([])
    expect(cleaned.planItems).toEqual([])
  })
})
