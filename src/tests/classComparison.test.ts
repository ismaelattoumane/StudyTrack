import { describe, expect, it } from 'vitest'
import { classSummary, compareToClass, formatDiff, validateClassStats } from '../services/classComparison'
import type { Evaluation } from '../types'

const ev = (over: Partial<Evaluation>): Evaluation => ({
  id: 'e', subjectId: 's', title: 't', score: 12, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-12-01', chapterId: null, comment: null,
  classAverage: 13.5, classMax: 15, classMin: 12, createdAt: '', updatedAt: '', ...over,
})

describe('compareToClass', () => {
  it('cas de la philo : 12 contre 13,5 de moyenne, pire note de la classe', () => {
    expect(compareToClass(ev({}))).toEqual({ diff: -1.5, level: 'below', extreme: 'lowest' })
  })
  it('au-dessus, dans la moyenne et meilleure note', () => {
    expect(compareToClass(ev({ score: 15 }))).toMatchObject({ diff: 1.5, level: 'above', extreme: 'best' })
    expect(compareToClass(ev({ score: 13.8 }))).toMatchObject({ level: 'near', extreme: null })
  })
  it('ramène sur 20 quand le barème diffère', () => {
    expect(compareToClass(ev({ score: 8, maxScore: 10, classAverage: 6, classMax: 9, classMin: 3 }))?.diff).toBe(4)
  })
  it('null sans note ou sans moyenne de classe', () => {
    expect(compareToClass(ev({ score: null }))).toBeNull()
    expect(compareToClass(ev({ classAverage: null }))).toBeNull()
    expect(compareToClass({ score: 12, maxScore: 20 })).toBeNull()
  })
  it('pas d’extrême si min et max sont identiques', () => {
    expect(compareToClass(ev({ classMax: 12, classMin: 12, classAverage: 12 }))?.extreme).toBeNull()
  })
})

describe('classSummary', () => {
  it('moyenne pondérée des écarts, ignore les évaluations sans stats', () => {
    const s = classSummary([ev({ score: 12, coefficient: 1 }), ev({ score: 16.5, coefficient: 2 }), ev({ classAverage: null })])
    // (-1.5*1 + 3*2) / 3 = 1.5
    expect(s).toEqual({ diff: 1.5, level: 'above', count: 2 })
    expect(classSummary([ev({ classAverage: null })])).toBeNull()
  })
})

describe('formatDiff & validateClassStats', () => {
  it('format', () => {
    expect(formatDiff(-1.5)).toBe('−1,5')
    expect(formatDiff(2)).toBe('+2,0')
    expect(formatDiff(0)).toBe('0')
  })
  it('refuse les incohérences', () => {
    expect(validateClassStats({ classAverage: 13.5, classMax: 15, classMin: 12 }, 20)).toBeNull()
    expect(validateClassStats({ classAverage: null, classMax: 10, classMin: 12 }, 20)).not.toBeNull()
    expect(validateClassStats({ classAverage: 18, classMax: 15, classMin: null }, 20)).not.toBeNull()
    expect(validateClassStats({ classAverage: 5, classMax: null, classMin: 8 }, 20)).not.toBeNull()
    expect(validateClassStats({ classAverage: null, classMax: 99, classMin: null }, 20)).not.toBeNull()
    expect(validateClassStats({ classAverage: null, classMax: null, classMin: null }, 20)).toBeNull()
  })
})
