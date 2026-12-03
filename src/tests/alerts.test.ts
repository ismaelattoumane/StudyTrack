import { describe, it, expect } from 'vitest'
import { computeAlerts, dropAlert, targetAlert } from '../services/alerts'
import type { Evaluation, Subject } from '../types'

const subject = { id: 's1', name: 'Maths', targetAverage: null, isArchived: false, color: '#fff', category: 'scientific' } as unknown as Subject
let n = 0
function ev(score: number, date: string, extra: Partial<Evaluation> = {}): Evaluation {
  n++
  return { id: `e${n}`, subjectId: 's1', title: `DS ${n}`, score, maxScore: 20, coefficient: 1, type: 'DS', date, chapterId: null, comment: null, createdAt: date, updatedAt: date, ...extra }
}

describe('alertes', () => {
  it('prévient quand la dernière note fait baisser la moyenne', () => {
    const a = dropAlert(subject, [ev(14, '2026-11-01'), ev(14, '2026-11-10'), ev(6, '2026-12-01')])
    expect(a !== null).toBe(true)
    expect(a?.kind).toBe('drop')
  })
  it('ne prévient pas pour une petite baisse ou une hausse', () => {
    expect(dropAlert(subject, [ev(14, '2026-11-01'), ev(13.8, '2026-12-01')])).toBe(null)
    expect(dropAlert(subject, [ev(10, '2026-11-01'), ev(15, '2026-12-01')])).toBe(null)
  })
  it('ignore une seule note', () => {
    expect(dropAlert(subject, [ev(5, '2026-12-01')])).toBe(null)
  })
  it('indique la note à avoir pour atteindre l’objectif', () => {
    const s = { ...subject, targetAverage: 13 } as Subject
    const a = targetAlert(s, [ev(10, '2026-11-01'), ev(12, '2026-11-10')])
    expect(a !== null && a.message.includes('17')).toBe(true)
  })
  it('compte les évaluations proches et trie les plus urgentes d’abord', () => {
    const list = computeAlerts([subject], [ev(14, '2026-11-01')], [{ id: 'x1', subjectId: 's1', title: 'DS n°3', date: '2026-12-04', chapterIds: [], notionIds: [] }], '2026-12-03')
    expect(list[0]?.kind).toBe('exam')
    expect(list[0]?.message.includes('demain')).toBe(true)
  })
})
