import { describe, it, expect } from 'vitest'
import {
  addDays, dayDiff, weekdayOf, parseTime, formatTime, validateSlot, defaultPrefs, revisionNeeds, freeIntervals,
  proposePlan, checkItemPlacement, cleanPlanner, emptyPlanner, type ProposeInput,
} from '../services/planner'
import type { Chapter, Notion } from '../types'
import type { PlanItem, ScheduleSlot, UpcomingExam } from '../types/planner'

const T = '2026-09-01T00:00:00Z'
function chapter(id: string, subjectId = 's1'): Chapter {
  return { id, subjectId, title: id, description: null, status: 'not_started', startDate: null, endDate: null, createdAt: T, updatedAt: T }
}
function notion(id: string, chapterId: string, masteryLevel: Notion['masteryLevel'] = 'not_studied'): Notion {
  return { id, chapterId, title: id, description: null, masteryLevel, lastReviewedAt: null, comment: null }
}
function exam(date: string, chapterIds: string[], notionIds: string[] = []): UpcomingExam {
  return { id: 'x1', subjectId: 's1', title: 'DS', date, chapterIds, notionIds }
}
let counter = 0
function input(over: Partial<ProposeInput>): ProposeInput {
  counter = 0
  return {
    exam: exam('2026-12-10', ['c1']),
    chapters: [chapter('c1')],
    notions: [notion('n1', 'c1'), notion('n2', 'c1')],
    schedule: [],
    prefs: defaultPrefs(),
    occupied: [],
    today: '2026-12-01', // mardi
    newId: () => `p${++counter}`,
    ...over,
  }
}

describe('dates et heures', () => {
  it('parseTime / formatTime', () => {
    expect(parseTime('08:05')).toBe(485)
    expect(parseTime('8:05')).toBe(485)
    expect(parseTime('24:00')).toBeNull()
    expect(parseTime('12:60')).toBeNull()
    expect(parseTime('abc')).toBeNull()
    expect(formatTime(485)).toBe('08:05')
  })
  it('addDays gère fin de mois et d’année', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('dayDiff', () => {
    expect(dayDiff('2026-12-01', '2026-12-10')).toBe(9)
    expect(dayDiff('2026-12-10', '2026-12-01')).toBe(-9)
    expect(dayDiff('x', '2026-12-01')).toBeNull()
  })
  it('weekdayOf : 1 lundi … 7 dimanche', () => {
    expect(weekdayOf('2026-11-30')).toBe(1)
    expect(weekdayOf('2026-12-06')).toBe(7)
  })
})

describe('validateSlot', () => {
  it('refuse les créneaux invalides', () => {
    expect(validateSlot({ weekday: 0, start: '08:00', end: '09:00' })).not.toBeNull()
    expect(validateSlot({ weekday: 1, start: '9:00', end: '08:00' })).not.toBeNull()
    expect(validateSlot({ weekday: 1, start: 'x', end: '08:00' })).not.toBeNull()
    expect(validateSlot({ weekday: 1, start: '08:00', end: '09:00' })).toBeNull()
  })
})

describe('revisionNeeds', () => {
  it('dépend de la maîtrise des notions', () => {
    const needs = revisionNeeds(exam('2026-12-10', ['c1']), [chapter('c1')], [notion('a', 'c1', 'not_studied'), notion('b', 'c1', 'mastered')])
    expect(needs[0]!.minutes).toBe(35)
    expect(needs[0]!.notionIds).toEqual(['a', 'b'])
  })
  it('ne retient que les notions choisies', () => {
    const needs = revisionNeeds(exam('2026-12-10', ['c1'], ['a']), [chapter('c1')], [notion('a', 'c1', 'learning'), notion('b', 'c1')])
    expect(needs[0]!.notionIds).toEqual(['a'])
    expect(needs[0]!.minutes).toBe(20)
  })
  it('chapitre sans notion : durée par défaut ; chapitre inconnu ignoré', () => {
    const needs = revisionNeeds(exam('2026-12-10', ['c1', 'zz']), [chapter('c1')], [])
    expect(needs).toHaveLength(1)
    expect(needs[0]!.minutes).toBe(45)
  })
})

describe('freeIntervals', () => {
  const prefs = defaultPrefs()
  it('retire les cours de la plage de travail', () => {
    const schedule: ScheduleSlot[] = [{ id: 'a', weekday: 2, start: '17:00', end: '19:00', label: 'Soutien' }]
    const f = freeIntervals('2026-12-01', prefs, schedule, [])
    expect(f).toEqual([{ start: 19 * 60, end: 21 * 60 }])
  })
  it('un jour sans plage n’a aucun créneau', () => {
    const p = { ...prefs, windows: { ...prefs.windows, '2': null } }
    expect(freeIntervals('2026-12-01', p, [], [])).toEqual([])
  })
  it('garde une pause autour des séances déjà posées', () => {
    const o = [{ date: '2026-12-01', start: '18:00', end: '18:45' }]
    const f = freeIntervals('2026-12-01', prefs, [], o)
    expect(f[0]!.end).toBe(17 * 60 + 50)
    expect(f[1]!.start).toBe(18 * 60 + 55)
  })
})

describe('proposePlan', () => {
  it('place des séances avant l’examen, jamais le jour J', () => {
    const r = proposePlan(input({}))
    expect(r.items.length).toBeGreaterThan(0)
    expect(r.unplacedMinutes).toBe(0)
    for (const i of r.items) {
      expect(i.date < '2026-12-10').toBe(true)
      expect(i.date >= '2026-12-01').toBe(true)
      expect(i.status).toBe('proposed')
    }
  })

  it('ne chevauche jamais l’emploi du temps ni les autres séances', () => {
    const schedule: ScheduleSlot[] = [1, 2, 3, 4, 5].map((d) => ({ id: `s${d}`, weekday: d, start: '17:00', end: '19:30', label: 'Cours' }))
    const r = proposePlan(input({ schedule, notions: Array.from({ length: 8 }, (_, i) => notion(`n${i}`, 'c1')) }))
    for (const i of r.items) {
      expect(checkItemPlacement(i, schedule, r.items, '2026-12-10')).toBeNull()
    }
  })

  it('respecte le maximum de minutes par jour', () => {
    const prefs = { ...defaultPrefs(), maxMinutesPerDay: 60 }
    const r = proposePlan(input({ prefs, notions: Array.from({ length: 10 }, (_, i) => notion(`n${i}`, 'c1')) }))
    const byDay = new Map<string, number>()
    for (const i of r.items) byDay.set(i.date, (byDay.get(i.date) ?? 0) + (parseTime(i.end)! - parseTime(i.start)!))
    for (const total of byDay.values()) expect(total).toBeLessThanOrEqual(60)
  })

  it('répartit les séances sur plusieurs jours', () => {
    const r = proposePlan(input({ notions: Array.from({ length: 10 }, (_, i) => notion(`n${i}`, 'c1')) }))
    expect(new Set(r.items.map((i) => i.date)).size).toBeGreaterThan(2)
  })

  it('ajoute une synthèse la veille quand il y a assez à réviser', () => {
    const r = proposePlan(input({ notions: Array.from({ length: 6 }, (_, i) => notion(`n${i}`, 'c1')) }))
    const recap = r.items.filter((i) => i.recap)
    expect(recap).toHaveLength(1)
    expect(recap[0]!.date).toBe('2026-12-09')
    expect(parseTime(recap[0]!.end)! - parseTime(recap[0]!.start)!).toBe(30)
  })

  it('signale le manque de temps au lieu de dépasser les contraintes', () => {
    const r = proposePlan(input({ exam: exam('2026-12-03', ['c1']), notions: Array.from({ length: 30 }, (_, i) => notion(`n${i}`, 'c1')) }))
    expect(r.unplacedMinutes).toBeGreaterThan(0)
    expect(r.warnings.some((w) => w.includes('Il manque'))).toBe(true)
  })

  it('refuse un examen passé ou le jour même', () => {
    expect(proposePlan(input({ exam: exam('2026-12-01', ['c1']) })).items).toEqual([])
    expect(proposePlan(input({ exam: exam('2026-11-20', ['c1']) })).warnings.length).toBe(1)
  })

  it('refuse un examen sans chapitre', () => {
    const r = proposePlan(input({ exam: exam('2026-12-10', []) }))
    expect(r.items).toEqual([])
    expect(r.warnings[0]).toContain('chapitre')
  })

  it('aujourd’hui : ne propose rien avant l’heure actuelle', () => {
    const r = proposePlan(input({ nowMinutes: 19 * 60 + 40, exam: exam('2026-12-02', ['c1']) }))
    for (const i of r.items) {
      if (i.date === '2026-12-01') expect(parseTime(i.start)!).toBeGreaterThanOrEqual(19 * 60 + 55)
    }
  })

  it('tient compte des séances déjà posées pour un autre examen', () => {
    const first = proposePlan(input({}))
    const second = proposePlan(input({ occupied: first.items, exam: { ...exam('2026-12-10', ['c1']), id: 'x2' } }))
    const all = [...first.items, ...second.items]
    for (const i of second.items) expect(checkItemPlacement(i, [], all, '2026-12-10')).toBeNull()
  })

  it('est déterministe', () => {
    const a = proposePlan(input({}))
    const b = proposePlan(input({}))
    expect(a).toEqual(b)
  })
})

describe('checkItemPlacement', () => {
  const schedule: ScheduleSlot[] = [{ id: 'a', weekday: 2, start: '18:00', end: '19:00', label: 'Cours' }]
  const base = { id: 'i', date: '2026-12-01', start: '17:00', end: '17:45' }
  it('accepte une séance libre', () => {
    expect(checkItemPlacement(base, schedule, [], '2026-12-10')).toBeNull()
  })
  it('refuse un chevauchement de cours', () => {
    expect(checkItemPlacement({ ...base, start: '18:30', end: '19:30' }, schedule, [], '2026-12-10')).toContain('Cours')
  })
  it('accepte un créneau collé au cours', () => {
    expect(checkItemPlacement({ ...base, start: '19:00', end: '19:45' }, schedule, [], '2026-12-10')).toBeNull()
  })
  it('refuse après la date de l’examen', () => {
    expect(checkItemPlacement({ ...base, date: '2026-12-10' }, [], [], '2026-12-10')).not.toBeNull()
  })
  it('refuse heures incohérentes', () => {
    expect(checkItemPlacement({ ...base, start: '18:00', end: '17:00' }, [], [], null)).not.toBeNull()
  })
  it('refuse le chevauchement avec une autre séance mais pas avec elle-même', () => {
    const other: PlanItem = { id: 'o', examId: 'x', chapterId: null, notionIds: [], date: '2026-12-01', start: '17:30', end: '18:00', status: 'accepted', recap: false }
    expect(checkItemPlacement(base, [], [other], null)).not.toBeNull()
    expect(checkItemPlacement({ ...base, id: 'o' }, [], [other], null)).toBeNull()
  })
})

describe('cleanPlanner', () => {
  it('retire les références supprimées', () => {
    const p = emptyPlanner()
    p.exams = [exam('2026-12-10', ['c1', 'cX'], ['n1', 'nX']), { ...exam('2026-12-11', []), id: 'x2', subjectId: 'gone' }]
    p.planItems = [
      { id: 'i1', examId: 'x1', chapterId: 'cX', notionIds: ['nX'], date: '2026-12-05', start: '18:00', end: '18:45', status: 'proposed', recap: false },
      { id: 'i2', examId: 'x2', chapterId: null, notionIds: [], date: '2026-12-05', start: '19:00', end: '19:45', status: 'proposed', recap: false },
    ]
    p.bac.subjectMapping = { s1: 'lva', gone: 'lvb' }
    const c = cleanPlanner(p, { subjects: new Set(['s1']), chapters: new Set(['c1']), notions: new Set(['n1']) })
    expect(c.exams).toHaveLength(1)
    expect(c.exams[0]!.chapterIds).toEqual(['c1'])
    expect(c.exams[0]!.notionIds).toEqual(['n1'])
    expect(c.planItems).toHaveLength(1)
    expect(c.planItems[0]!.chapterId).toBeNull()
    expect(c.bac.subjectMapping).toEqual({ s1: 'lva' })
  })
})

describe('proposePlan : séances conservées', () => {
  it('réduit le temps à planifier des séances déjà acceptées', () => {
    const notions = Array.from({ length: 6 }, (_, i) => notion(`n${i}`, 'c1')) // 180 min
    const full = proposePlan(input({ notions }))
    const sum = (items: PlanItem[]) => items.filter((i) => !i.recap).reduce((a, i) => a + parseTime(i.end)! - parseTime(i.start)!, 0)
    expect(sum(full.items)).toBe(180)
    const kept: PlanItem = { id: 'k', examId: 'x1', chapterId: 'c1', notionIds: [], date: '2026-12-02', start: '18:00', end: '19:00', status: 'accepted', recap: false }
    const again = proposePlan(input({ notions, keep: [kept], occupied: [kept] }))
    expect(sum(again.items)).toBe(120)
    for (const i of again.items) expect(checkItemPlacement(i, [], [kept, ...again.items], '2026-12-10')).toBeNull()
  })
  it('ne replanifie rien quand tout est déjà couvert', () => {
    const kept: PlanItem = { id: 'k', examId: 'x1', chapterId: 'c1', notionIds: [], date: '2026-12-02', start: '14:00', end: '17:00', status: 'accepted', recap: false }
    const r = proposePlan(input({ keep: [kept], occupied: [kept] }))
    expect(r.items).toEqual([])
    expect(r.warnings.length).toBe(1)
  })
})
