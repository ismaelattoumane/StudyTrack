import { describe, expect, it } from 'vitest'
import { buildWeek, matchSubject, weekStartOf } from '../services/weekLayout'
import type { PlannerData } from '../types/planner'

const subjects = [
  { id: 'm', name: 'Mathématiques', color: '#38bdf8' },
  { id: 'h', name: 'Histoire-Géographie', color: '#34d399' },
]

function planner(over: Partial<PlannerData> = {}): PlannerData {
  return {
    bac: { examGrades: {}, premiereAverages: {}, terminaleOverrides: {}, subjectMapping: {}, coefficientOverrides: {} },
    schedule: [],
    prefs: {} as never,
    exams: [],
    planItems: [],
    ...over,
  } as PlannerData
}

describe('weekStartOf', () => {
  it('renvoie le lundi', () => {
    expect(weekStartOf('2026-12-02')).toBe('2026-11-30') // mercredi
    expect(weekStartOf('2026-11-30')).toBe('2026-11-30') // lundi
    expect(weekStartOf('2026-12-06')).toBe('2026-11-30') // dimanche
  })
})

describe('matchSubject', () => {
  it('ignore accents et majuscules', () => {
    expect(matchSubject('MATHEMATIQUES', subjects)?.id).toBe('m')
    expect(matchSubject('Histoire-géo', subjects)?.id).toBe('h')
    expect(matchSubject('Sport', subjects)).toBeNull()
  })
})

describe('buildWeek', () => {
  const base = { weekStart: '2026-11-30', today: '2026-12-02', subjects, chapters: [{ id: 'c1', title: 'Fonctions' }] }

  it('place cours, séances et évaluations sur les bons jours', () => {
    const w = buildWeek({
      ...base,
      planner: planner({
        schedule: [{ id: 's1', weekday: 1, start: '08:00', end: '10:00', label: 'Mathématiques' }],
        exams: [{ id: 'x', subjectId: 'm', title: 'DS', date: '2026-12-04', chapterIds: [], notionIds: [] }],
        planItems: [{ id: 'p', examId: 'x', chapterId: 'c1', notionIds: [], date: '2026-12-02', start: '18:00', end: '19:30', status: 'accepted', recap: false }],
      }),
    })
    expect(w.days.length).toBe(7)
    expect(w.days[0]!.blocks[0]).toMatchObject({ kind: 'class', color: '#38bdf8' })
    expect(w.days[2]!.isToday).toBe(true)
    expect(w.days[2]!.blocks[0]).toMatchObject({ kind: 'plan', label: 'Mathématiques · Fonctions', itemId: 'p' })
    expect(w.days[4]!.exams[0]!.title).toBe('DS')
    expect(w.days[5]!.hasContent).toBe(false)
  })
  it('élargit la plage horaire pour contenir les séances tardives et reste dans les bornes', () => {
    const w = buildWeek({
      ...base,
      planner: planner({ planItems: [{ id: 'p', examId: 'x', chapterId: null, notionIds: [], date: '2026-12-01', start: '19:30', end: '21:15', status: 'proposed', recap: true }] }),
    })
    expect(w.startMin).toBe(8 * 60)
    expect(w.endMin).toBe(22 * 60)
  })
  it('ignore les horaires invalides', () => {
    const w = buildWeek({ ...base, planner: planner({ schedule: [{ id: 's', weekday: 1, start: '10:00', end: '09:00', label: 'X' }] }) })
    expect(w.days[0]!.blocks.length).toBe(0)
  })
})
