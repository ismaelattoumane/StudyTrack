import { describe, it, expect } from 'vitest'
import { countedEvaluations, subjectAverage } from '../services/calculations'
import type { Evaluation } from '../types'

let n = 0
function ev(score: number, opts: { optional?: boolean; coefficient?: number; maxScore?: number } = {}): Evaluation {
  n++
  return {
    id: `e${n}`,
    subjectId: 's1',
    title: `Eval ${n}`,
    score,
    maxScore: opts.maxScore ?? 20,
    coefficient: opts.coefficient ?? 1,
    type: 'DS',
    date: '2026-12-01',
    chapterId: null,
    comment: null,
    optional: opts.optional ?? false,
    createdAt: '',
    updatedAt: '',
  }
}

describe('évaluations optionnelles', () => {
  it('compte quand elle fait monter la moyenne', () => {
    const list = [ev(10), ev(12), ev(16, { optional: true })]
    expect(subjectAverage(list)).toBeCloseTo((10 + 12 + 16) / 3, 6)
    expect(countedEvaluations(list).length).toBe(3)
  })

  it('ne compte pas quand elle fait baisser la moyenne', () => {
    const list = [ev(10), ev(12), ev(5, { optional: true })]
    expect(subjectAverage(list)).toBeCloseTo(11, 6)
    expect(countedEvaluations(list).length).toBe(2)
  })

  it('ne compte pas si elle est égale à la moyenne', () => {
    const list = [ev(10), ev(12), ev(11, { optional: true })]
    expect(countedEvaluations(list).length).toBe(2)
  })

  it('tient compte du barème et du coefficient', () => {
    const list = [ev(10), ev(9, { optional: true, maxScore: 10, coefficient: 2 })]
    // 9/10 = 18/20 > 10 : compte, pondérée par 2
    expect(subjectAverage(list)).toBeCloseTo((10 + 18 * 2) / 3, 6)
  })

  it('garde la meilleure puis écarte celle qui ne monte plus la moyenne', () => {
    const list = [ev(10), ev(18, { optional: true }), ev(11, { optional: true })]
    // après 10 et 18 : moyenne 14 ; 11 < 14 → écartée
    expect(subjectAverage(list)).toBeCloseTo(14, 6)
    expect(countedEvaluations(list).length).toBe(2)
  })

  it('compte la seule optionnelle quand il n’y a rien d’autre', () => {
    expect(subjectAverage([ev(8, { optional: true })])).toBeCloseTo(8, 6)
  })

  it('sans optionnelle, rien ne change', () => {
    expect(subjectAverage([ev(10), ev(14)])).toBeCloseTo(12, 6)
  })
})
