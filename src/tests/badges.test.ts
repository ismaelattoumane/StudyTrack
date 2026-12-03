import { describe, expect, it } from 'vitest'
import { BADGES, computeBadges, levelFor } from '../services/badges'
import type { AppData } from '../app/providers/appDataContext'

const T = '2026-12-02T08:00:00.000Z'
function empty(): AppData {
  return {
    subjects: [], evaluations: [], chapters: [], notions: [], revisionSessions: [], objectives: [], settings: null,
    planner: { bac: { examGrades: {}, premiereAverages: {}, terminaleOverrides: {}, subjectMapping: {}, coefficientOverrides: {} }, schedule: [], prefs: {} as never, exams: [], planItems: [] },
  }
}
const session = (date: string, duration: number) => ({ id: date + duration, subjectId: 's', chapterId: null, date, duration, comment: null, masteryBefore: null, masteryAfter: null, createdAt: T })

describe('levelFor', () => {
  it('niveaux croissants', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, nextAt: 60, progress: 0 })
    expect(levelFor(59).level).toBe(1)
    expect(levelFor(60).level).toBe(2)
    expect(levelFor(240).level).toBe(3)
    expect(levelFor(-5).xp).toBe(0)
  })
})

describe('computeBadges', () => {
  it('aucun badge sur des données vides', () => {
    const r = computeBadges(empty(), '2026-12-02')
    expect(r.earnedCount).toBe(0)
    expect(r.next).toBeNull()
    expect(r.level.level).toBe(1)
  })
  it('série, séances, minutes', () => {
    const d = empty()
    d.revisionSessions = [session('2026-11-30', 30), session('2026-12-01', 40), session('2026-12-02', 30)] as never
    const r = computeBadges(d, '2026-12-02')
    const earned = r.badges.filter((b) => b.earned).map((b) => b.id)
    for (const id of ['streak-3', 'sessions-1', 'minutes-60']) expect(earned.includes(id)).toBe(true)
    expect(earned).not.toContain('streak-7')
    expect(r.next !== null).toBe(true)
  })
  it('notes : meilleure note et au-dessus de la classe', () => {
    const d = empty()
    d.evaluations = [{ id: 'e', subjectId: 's', title: 't', score: 16, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-12-01', chapterId: null, comment: null, classAverage: 12, createdAt: T, updatedAt: T }] as never
    const ids = computeBadges(d, '2026-12-02').badges.filter((b) => b.earned).map((b) => b.id)
    for (const id of ['eval-1', 'score-15', 'class-1']) expect(ids.includes(id)).toBe(true)
    expect(ids).not.toContain('score-18')
  })
  it('identifiants uniques', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
  })
})
