import { describe, it, expect } from 'vitest'
import { buildReminders, MAX_REMINDERS } from '../services/pushReminders'
import type { Chapter, Subject } from '../types'
import type { PlanItem, UpcomingExam } from '../types/planner'

const subjects = [{ id: 's1', name: 'Maths' }] as unknown as Subject[]
const chapters = [{ id: 'c1', title: 'Suites' }] as unknown as Chapter[]
const NOW = new Date(2026, 11, 4, 9, 0) // 4 décembre 2026, 9 h (heure locale)
const local = (y: number, m: number, d: number, h: number, mi = 0) => new Date(y, m - 1, d, h, mi).toISOString()
const exam = (id: string, date: string): UpcomingExam => ({ id, subjectId: 's1', title: 'DS', date, chapterIds: [], notionIds: [] })
const item = (id: string, date: string, start: string, end: string, status: PlanItem['status'] = 'accepted'): PlanItem => ({ id, examId: 'x1', chapterId: 'c1', notionIds: [], date, start, end, status, recap: false })

describe('buildReminders', () => {
  it('rappelle la veille à 18 h et le matin à 7 h 30', () => {
    const r = buildReminders({ subjects, chapters, exams: [exam('x1', '2026-12-10')], planItems: [] }, NOW)
    expect(r.length).toBe(2)
    expect(r[0]?.at).toBe(local(2026, 12, 9, 18))
    expect(r[0]?.title.includes('demain')).toBe(true)
    expect(r[1]?.at).toBe(local(2026, 12, 10, 7, 30))
    expect(r[1]?.body.includes('Maths')).toBe(true)
  })

  it('oublie les rappels déjà passés', () => {
    const r = buildReminders({ subjects, chapters, exams: [exam('x1', '2026-12-04')], planItems: [] }, NOW)
    expect(r.length).toBe(0) // la veille et 7 h 30 sont derrière nous
  })

  it('prévient 10 minutes avant une séance, avec matière, chapitre et durée', () => {
    const r = buildReminders({ subjects, chapters, exams: [exam('x1', '2026-12-10')], planItems: [item('p1', '2026-12-05', '18:00', '18:45')] }, NOW)
    const plan = r.find((x) => x.id === 'plan|p1')
    expect(plan?.at).toBe(local(2026, 12, 5, 17, 50))
    expect(plan?.body).toBe('Maths · Suites · 45 min')
  })

  it('ignore les séances faites, passées ou trop lointaines', () => {
    const r = buildReminders(
      { subjects, chapters, exams: [], planItems: [item('a', '2026-12-05', '18:00', '19:00', 'done'), item('b', '2026-12-03', '18:00', '19:00'), item('c', '2027-02-01', '18:00', '19:00'), item('d', '2026-12-04', '09:05', '10:00')] },
      NOW
    )
    expect(r.length).toBe(0) // d : « 10 min avant » est déjà passé
  })

  it('trie par heure et plafonne', () => {
    const many = Array.from({ length: 100 }, (_, i) => item(`p${i}`, '2026-12-08', '18:00', '18:30'))
    const r = buildReminders({ subjects, chapters, exams: [], planItems: many }, NOW)
    expect(r.length).toBe(MAX_REMINDERS)
  })
})
