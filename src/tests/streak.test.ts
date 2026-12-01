import { describe, expect, it } from 'vitest'
import { computeStreak, examsSoon } from '../services/streak'

describe('computeStreak', () => {
  it('aucune révision', () => {
    expect(computeStreak([], '2026-12-01')).toEqual({ current: 0, best: 0, doneToday: false })
  })
  it('compte les jours consécutifs jusqu’à aujourd’hui', () => {
    const r = computeStreak(['2026-11-29', '2026-11-30', '2026-12-01'], '2026-12-01')
    expect(r).toEqual({ current: 3, best: 3, doneToday: true })
  })
  it('la série d’hier reste vivante tant qu’aujourd’hui n’est pas passé', () => {
    const r = computeStreak(['2026-11-29', '2026-11-30'], '2026-12-01')
    expect(r.current).toBe(2)
    expect(r.doneToday).toBe(false)
  })
  it('un jour sans révision casse la série', () => {
    const r = computeStreak(['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-30'], '2026-12-01')
    expect(r.current).toBe(1)
    expect(r.best).toBe(3)
  })
  it('plusieurs séances le même jour et dates ISO complètes', () => {
    const r = computeStreak(['2026-12-01T08:00:00.000Z', '2026-12-01', '2026-11-30T20:00:00Z'], '2026-12-01')
    expect(r.current).toBe(2)
  })
  it('ignore les dates futures et invalides', () => {
    expect(computeStreak(['2027-01-01', 'abc'], '2026-12-01').best).toBe(0)
  })
  it('passe correctement un changement de mois', () => {
    expect(computeStreak(['2026-11-30', '2026-12-01'], '2026-12-01').current).toBe(2)
  })
})

describe('examsSoon', () => {
  const exams = [{ date: '2026-12-03', t: 'b' }, { date: '2026-12-01', t: 'a' }, { date: '2026-12-20', t: 'c' }, { date: '2026-11-30', t: 'old' }]
  it('garde les évaluations proches avec le nombre de jours', () => {
    const r = examsSoon(exams, '2026-12-01', 3)
    expect(r.map((e) => [e.t, e.inDays])).toEqual([['a', 0], ['b', 2]])
  })
})
