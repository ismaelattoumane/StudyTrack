import { describe, expect, it } from 'vitest'
import { clock, parseFocus, remainingSeconds, workedMinutes } from '../services/focus'

const s = { startedAt: 1_000_000, plannedMinutes: 30 }

describe('focus', () => {
  it('secondes restantes', () => {
    expect(remainingSeconds(s, 1_000_000)).toBe(1800)
    expect(remainingSeconds(s, 1_000_000 + 10 * 60_000)).toBe(1200)
    expect(remainingSeconds(s, 1_000_000 + 99 * 60_000)).toBe(0)
  })
  it('minutes travaillées : au moins 1, au plus la durée prévue', () => {
    expect(workedMinutes(s, 1_000_000 + 5_000)).toBe(1)
    expect(workedMinutes(s, 1_000_000 + 12 * 60_000)).toBe(12)
    expect(workedMinutes(s, 1_000_000 + 5 * 3_600_000)).toBe(30)
  })
  it('affichage mm:ss', () => {
    expect(clock(0)).toBe('00:00')
    expect(clock(1800)).toBe('30:00')
    expect(clock(65)).toBe('01:05')
  })
  it('relit un enregistrement valide et refuse le reste', () => {
    const ok = { itemId: 'p', subjectId: 's', chapterId: null, label: 'Maths', color: '#38d0ff', startedAt: 5, plannedMinutes: 45 }
    expect(parseFocus(ok)).toEqual(ok)
    expect(parseFocus({ ...ok, plannedMinutes: 0 })).toBeNull()
    expect(parseFocus({ ...ok, plannedMinutes: 9999 })).toBeNull()
    expect(parseFocus({ ...ok, startedAt: 'x' })).toBeNull()
    expect(parseFocus(null)).toBeNull()
    expect(parseFocus('texte')).toBeNull()
  })
})
