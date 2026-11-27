import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { IndexedDBStorage } from '../services/storage.indexeddb'
import { subjectSchema, evaluationSchema } from '../types/schemas'

describe('schemas', () => {
  it('rejects negative score', () => {
    expect(() => evaluationSchema.parse({ subjectId: 's', title: 't', score: -1, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01' })).toThrow()
  })
  it('rejects non-positive maxScore', () => {
    expect(() => evaluationSchema.parse({ subjectId: 's', title: 't', score: 10, maxScore: 0, coefficient: 1, type: 'DS', date: '2026-01-01' })).toThrow()
  })
  it('rejects non-positive coefficient', () => {
    expect(() => evaluationSchema.parse({ subjectId: 's', title: 't', score: 10, maxScore: 20, coefficient: 0, type: 'DS', date: '2026-01-01' })).toThrow()
  })
  it('validates subject', () => {
    expect(subjectSchema.parse({ name: 'Maths', category: 'tronc', color: '#fff' })).toBeTruthy()
  })
})

describe('storage', () => {
  let repo: IndexedDBStorage
  beforeEach(() => { repo = new IndexedDBStorage() })
  it('creates subject and evaluation with relation', async () => {
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const e = await repo.createEvaluation({ subjectId: s.id, title: 'DS1', score: 15, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01' })
    expect(e.subjectId).toBe(s.id)
    const list = await repo.getEvaluationsBySubject(s.id)
    expect(list).toHaveLength(1)
  })
  it('rejects evaluation for missing subject', async () => {
    await expect(repo.createEvaluation({ subjectId: 'nope', title: 'DS1', score: 15, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01' })).rejects.toThrow()
  })
  it('delete subject returns impact', async () => {
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    await repo.createEvaluation({ subjectId: s.id, title: 'DS1', score: 15, maxScore: 20, coefficient: 1, type: 'DS', date: '2026-01-01' })
    const impact = await repo.deleteSubject(s.id)
    expect(impact.evaluations).toBe(1)
  })
})
EOF
echo done