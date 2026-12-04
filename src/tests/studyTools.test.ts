import { describe, it, expect } from 'vitest'
import { isDue, nextSchedule } from '../services/leitner'
import { causeStats, createMistake, dueMistakes, reviewMistake, validateMistake } from '../services/mistakes'
import { formatClock, mockSummary, remainingSeconds, validateMockScore } from '../services/mockExam'
import { cleanStudy, emptyStudy, getStudy, updateStudy } from '../services/study'
import { emptyPlanner } from '../services/planner'
import type { Evaluation } from '../types'
import type { MockExam } from '../types/study'

const TODAY = '2026-12-04'
const input = { subjectId: 's1', chapterId: null, evaluationId: null, what: 'Dérivée de ln(u)', cause: 'method' as const, fix: 'u′/u' }

describe('leitner', () => {
  it('réussite : boîte suivante, espacement plus long', () => {
    expect(nextSchedule(1, true, TODAY)).toEqual({ box: 2, due: '2026-12-07' })
    expect(nextSchedule(4, true, TODAY)).toEqual({ box: 5, due: '2027-01-03' })
  })
  it('plafonne à la boîte 5', () => {
    expect(nextSchedule(5, true, TODAY).box).toBe(5)
  })
  it('échec : retour boîte 1, revue demain', () => {
    expect(nextSchedule(4, false, TODAY)).toEqual({ box: 1, due: '2026-12-05' })
  })
  it('isDue : jamais vue ou échéance atteinte', () => {
    expect(isDue({}, TODAY)).toBe(true)
    expect(isDue({ due: TODAY }, TODAY)).toBe(true)
    expect(isDue({ due: '2026-12-05' }, TODAY)).toBe(false)
  })
})

describe('carnet d’erreurs', () => {
  it('une nouvelle erreur est à revoir demain', () => {
    const m = createMistake(input, TODAY, 'm1')
    expect(m.due).toBe('2026-12-05')
    expect(m.status).toBe('open')
  })
  it('valide la saisie', () => {
    expect(validateMistake({ subjectId: '', what: 'x' })).not.toBe(null)
    expect(validateMistake({ subjectId: 's1', what: '   ' })).not.toBe(null)
    expect(validateMistake({ subjectId: 's1', what: 'ok' })).toBe(null)
  })
  it('réussir fait monter la boîte, échouer redescend, 5 réussites corrigent', () => {
    let m = createMistake(input, TODAY, 'm1')
    m = reviewMistake(m, true, TODAY)
    expect(m.box).toBe(2)
    m = reviewMistake(m, false, TODAY)
    expect(m.box).toBe(1)
    for (let i = 0; i < 4; i++) m = reviewMistake(m, true, TODAY)
    expect(m.box).toBe(5)
    m = reviewMistake(m, true, TODAY)
    expect(m.status).toBe('fixed')
  })
  it('liste seulement les erreurs ouvertes arrivées à échéance', () => {
    const a = createMistake(input, '2026-12-01', 'a') // due 12-02
    const b = createMistake(input, TODAY, 'b') // due 12-05
    const c = { ...createMistake(input, '2026-12-01', 'c'), status: 'fixed' as const }
    expect(dueMistakes([a, b, c], TODAY).map((m) => m.id).join()).toBe('a')
  })
  it('classe les causes', () => {
    const list = [createMistake(input, TODAY, '1'), createMistake({ ...input, cause: 'careless' }, TODAY, '2'), createMistake(input, TODAY, '3')]
    expect(causeStats(list)[0]).toEqual({ cause: 'method', count: 2 })
  })
})

describe('examen blanc', () => {
  const run = { subjectId: 's1', title: 'DS', durationMin: 55, startedAt: 1_000_000 }
  it('compte à rebours et dépassement', () => {
    expect(remainingSeconds(run, 1_000_000)).toBe(55 * 60)
    expect(remainingSeconds(run, 1_000_000 + 55 * 60_000 + 5000)).toBe(-5)
  })
  it('formate l’horloge', () => {
    expect(formatClock(3309)).toBe('55:09')
    expect(formatClock(3725)).toBe('1:02:05')
    expect(formatClock(-5)).toBe('−00:05')
  })
  it('valide la note', () => {
    expect(validateMockScore(null, 20)).not.toBe(null)
    expect(validateMockScore(21, 20)).not.toBe(null)
    expect(validateMockScore(12, 0)).not.toBe(null)
    expect(validateMockScore(12, 20)).toBe(null)
  })
  it('compare le blanc à la moyenne réelle', () => {
    const mocks = [{ id: 'a', subjectId: 's1', title: 'x', date: TODAY, durationMin: 55, score: 14, max: 20, note: null }, { id: 'b', subjectId: 's1', title: 'y', date: TODAY, durationMin: 55, score: 8, max: 10, note: null }, { id: 'c', subjectId: 's2', title: 'z', date: TODAY, durationMin: 55, score: 1, max: 20, note: null }] as MockExam[]
    const evals = [{ id: 'e', subjectId: 's1', title: 'DS', score: 10, maxScore: 20, coefficient: 1, type: 'DS', date: TODAY, chapterId: null, comment: null, createdAt: '', updatedAt: '' }] as unknown as Evaluation[]
    const s = mockSummary(mocks, evals, 's1')
    expect(s.count).toBe(2)
    expect(s.mockAverage).toBe(15) // (14 + 16) / 2
    expect(s.gap).toBe(5)
    expect(s.best).toBe(16)
  })
})

describe('study', () => {
  it('ajoute les données sans toucher au reste du planning', () => {
    const p = emptyPlanner()
    const next = updateStudy(p, (s) => ({ ...s, mistakes: [createMistake(input, TODAY, 'm1')] }))
    expect(getStudy(next).mistakes.length).toBe(1)
    expect(next.exams).toBe(p.exams)
  })
  it('nettoie ce qui pointe vers du supprimé', () => {
    const s = { ...emptyStudy(), mistakes: [createMistake(input, TODAY, 'm1'), createMistake({ ...input, subjectId: 'gone' }, TODAY, 'm2')], decks: { c1: { cards: [], updatedAt: '' }, c9: { cards: [], updatedAt: '' } } }
    const out = cleanStudy(s, { subjects: new Set(['s1']), chapters: new Set(['c1']) })
    expect(out.mistakes.length).toBe(1)
    expect(Object.keys(out.decks).join()).toBe('c1')
  })
})
