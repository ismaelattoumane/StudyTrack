import { describe, it, expect } from 'vitest'
import {
  normalizeScore,
  subjectAverage,
  generalAverage,
  ranking,
  requiredScore,
  projectedAverage,
  chapterProgress,
  notionMastery,
} from '../services/calculations'
import type { Evaluation, Chapter, Notion } from '../types'

describe('normalizeScore', () => {
  it('15/30 -> 10', () => expect(normalizeScore(15, 30)).toBe(10))
  it('10/10 -> 20', () => expect(normalizeScore(10, 10)).toBe(20))
  it('15/40 -> 7.5', () => expect(normalizeScore(15, 40)).toBe(7.5))
})

describe('subjectAverage', () => {
  it('weighted', () => {
    const evals: Evaluation[] = [
      { id: '1', subjectId: 's', title: 'a', score: 10, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01', chapterId: null, comment: null, createdAt: '', updatedAt: '' },
      { id: '2', subjectId: 's', title: 'b', score: 16, maxScore: 20, coefficient: 2, type: 'DS', date: '2026-01-01', chapterId: null, comment: null, createdAt: '', updatedAt: '' },
    ]
    expect(subjectAverage(evals)).toBeCloseTo((10 + 32) / 3)
  })
  it('ignores null score', () => {
    const evals: Evaluation[] = [
      { id: '1', subjectId: 's', title: 'a', score: null, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01', chapterId: null, comment: null, createdAt: '', updatedAt: '' },
    ]
    expect(subjectAverage(evals)).toBeNull()
  })
  it('empty -> null', () => expect(subjectAverage([])).toBeNull())
})

describe('generalAverage', () => {
  it('simple', () => expect(generalAverage([{ subjectId: 'a', average: 10 }, { subjectId: 'b', average: 14 }], 'simple')).toBe(12))
  it('weighted', () => expect(generalAverage([{ subjectId: 'a', average: 10 }, { subjectId: 'b', average: 14 }], 'weighted', { a: 1, b: 3 })).toBeCloseTo((10 + 42) / 4))
  it('empty -> null', () => expect(generalAverage([{ subjectId: 'a', average: null }], 'simple')).toBeNull())
})

describe('ranking', () => {
  it('sort desc with ties', () => {
    const r = ranking([
      { subjectId: 'a', name: 'A', average: 12 },
      { subjectId: 'b', name: 'B', average: 12 },
      { subjectId: 'c', name: 'C', average: 8 },
      { subjectId: 'd', name: 'D', average: null },
    ])
    expect(r.map((x) => x.rank)).toEqual([1, 1, 3])
    expect(r).toHaveLength(3)
  })
  it('filter category', () => {
    const r = ranking([
      { subjectId: 'a', name: 'A', average: 12, category: 'tronc' },
      { subjectId: 'b', name: 'B', average: 14, category: 'option' },
    ], 'option')
    expect(r).toHaveLength(1)
  })
})

describe('requiredScore', () => {
  it('computes needed', () => {
    const evals: Evaluation[] = [
      { id: '1', subjectId: 's', title: 'a', score: 10, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01', chapterId: null, comment: null, createdAt: '', updatedAt: '' },
    ]
    const res = requiredScore(evals, 15, 1)
    expect(res.status).toBe("possible")
    expect(res.score).toBeCloseTo(20)
  })
  it('impossible', () => {
    const evals: Evaluation[] = [
      { id: '1', subjectId: 's', title: 'a', score: 10, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01', chapterId: null, comment: null, createdAt: '', updatedAt: '' },
    ]
    const res = requiredScore(evals, 19, 1)
    expect(res.status).toBe("impossible")
  })
  it('invalid coeff', () => {
    expect(requiredScore([], 15, 0).status).toBe("invalid")
  })
})

describe('projectedAverage', () => {
  it('includes next', () => {
    const evals: Evaluation[] = [
      { id: '1', subjectId: 's', title: 'a', score: 10, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01', chapterId: null, comment: null, createdAt: '', updatedAt: '' },
    ]
    expect(projectedAverage(evals, 16, 1)).toBeCloseTo(13)
  })
})

describe('chapterProgress', () => {
  it('counts', () => {
    const ch: Chapter[] = [
      { id: '1', subjectId: 's', title: 'a', description: null, status: 'mastered', startDate: null, endDate: null, createdAt: '', updatedAt: '' },
      { id: '2', subjectId: 's', title: 'b', description: null, status: 'not_started', startDate: null, endDate: null, createdAt: '', updatedAt: '' },
    ]
    const p = chapterProgress(ch)
    expect(p.total).toBe(2)
    expect(p.mastered).toBe(1)
    expect(p.finished).toBe(1)
  })
})

describe('notionMastery', () => {
  it('counts levels', () => {
    const n: Notion[] = [
      { id: '1', chapterId: 'c', title: 'a', description: null, masteryLevel: 'mastered', lastReviewedAt: null, comment: null },
      { id: '2', chapterId: 'c', title: 'b', description: null, masteryLevel: 'not_studied', lastReviewedAt: null, comment: null },
    ]
    const m = notionMastery(n)
    expect(m.byLevel.mastered).toBe(1)
    expect(m.total).toBe(2)
  })
})
