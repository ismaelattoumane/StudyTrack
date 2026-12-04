import { describe, it, expect } from 'vitest'
import { autoPlan } from '../features/planning/autoPlan'
import { emptyPlanner } from '../services/planner'
import type { Chapter } from '../types'
import type { PlannerData, UpcomingExam } from '../types/planner'

const NOW = { date: '2026-12-04', minutes: 8 * 60 }
const ch = (id: string, status: Chapter['status'] = 'in_progress'): Chapter =>
  ({ id, subjectId: 's1', title: id, description: null, status, startDate: null, endDate: null }) as unknown as Chapter
const exam = (chapterIds: string[]): UpcomingExam => ({ id: 'x1', subjectId: 's1', title: 'DS', date: '2026-12-10', chapterIds, notionIds: [] })
const withExam = (e: UpcomingExam): PlannerData => ({ ...emptyPlanner(), exams: [e] })

describe('autoPlan', () => {
  it('crée et accepte les séances d’une évaluation sans plan', () => {
    const r = autoPlan(withExam(exam(['c1'])), [ch('c1')], [], NOW)
    expect(r.changed).toBe(true)
    expect(r.planner.planItems.length > 0).toBe(true)
    expect(r.planner.planItems.every((i) => i.status === 'accepted')).toBe(true)
  })

  it('est idempotente : un second passage ne change rien', () => {
    const first = autoPlan(withExam(exam(['c1'])), [ch('c1')], [], NOW)
    const second = autoPlan(first.planner, [ch('c1')], [], NOW)
    expect(second.changed).toBe(false)
  })

  it('replace une séance manquée', () => {
    const first = autoPlan(withExam(exam(['c1'])), [ch('c1')], [], NOW)
    const later = { date: '2026-12-07', minutes: 8 * 60 }
    const r = autoPlan(first.planner, [ch('c1')], [], later)
    expect(r.changed).toBe(true)
    expect(r.planner.planItems.every((i) => i.date >= later.date)).toBe(true)
    expect(r.planner.planItems.length > 0).toBe(true)
  })

  it('garde les séances faites, même passées', () => {
    const first = autoPlan(withExam(exam(['c1'])), [ch('c1')], [], NOW)
    const done = { ...first.planner, planItems: first.planner.planItems.map((i, k) => (k === 0 ? { ...i, status: 'done' as const } : i)) }
    const r = autoPlan(done, [ch('c1')], [], { date: '2026-12-08', minutes: 480 })
    expect(r.planner.planItems.some((i) => i.status === 'done')).toBe(true)
  })

  it('prend les chapitres non finis quand l’évaluation n’en a pas', () => {
    const r = autoPlan(withExam(exam([])), [ch('c1', 'mastered'), ch('c2'), ch('c3', 'done'), ch('c4')], [], NOW)
    const used = new Set(r.planner.planItems.map((i) => i.chapterId))
    expect(used.has('c1') || used.has('c3')).toBe(false)
    expect(used.has('c2')).toBe(true)
  })

  it('ne fait rien si l’option est coupée', () => {
    const p = withExam(exam(['c1']))
    const r = autoPlan({ ...p, prefs: { ...p.prefs, autoPlan: false } }, [ch('c1')], [], NOW)
    expect(r.changed).toBe(false)
    expect(r.planner.planItems.length).toBe(0)
  })

  it('ignore les évaluations passées', () => {
    const r = autoPlan(withExam({ ...exam(['c1']), date: '2026-12-01' }), [ch('c1')], [], NOW)
    expect(r.changed).toBe(false)
  })
})
