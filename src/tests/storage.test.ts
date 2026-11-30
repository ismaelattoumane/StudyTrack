import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { IndexedDBStorage } from '../services/storage.indexeddb'
import { emptyPlanner } from '../services/planner'
import { subjectSchema, evaluationSchema, chapterSchema, notionSchema, revisionSessionSchema, objectiveSchema } from '../types/schemas'

let dbCounter = 0
/** Une base vierge par test : aucun état partagé entre les tests. */
function fresh() {
  dbCounter++
  return new IndexedDBStorage(`studytrack-test-${dbCounter}`)
}

const evalInput = (subjectId: string, extra: Record<string, unknown> = {}) => ({
  subjectId,
  title: 'DS1',
  score: 15,
  maxScore: 20,
  coefficient: 1,
  type: 'DS' as const,
  date: '2026-01-01',
  ...extra,
})

describe('schemas', () => {
  it('rejette une note négative', () => {
    expect(() => evaluationSchema.parse(evalInput('s', { score: -1 }))).toThrow()
  })
  it('rejette un barème nul', () => {
    expect(() => evaluationSchema.parse(evalInput('s', { maxScore: 0 }))).toThrow()
  })
  it('rejette un coefficient nul ou négatif', () => {
    expect(() => evaluationSchema.parse(evalInput('s', { coefficient: 0 }))).toThrow()
    expect(() => evaluationSchema.parse(evalInput('s', { coefficient: -1 }))).toThrow()
  })
  it('rejette une date invalide ou vide', () => {
    expect(() => evaluationSchema.parse(evalInput('s', { date: 'nope' }))).toThrow()
    expect(() => evaluationSchema.parse(evalInput('s', { date: '' }))).toThrow()
  })
  it('accepte une évaluation sans note', () => {
    expect(evaluationSchema.parse(evalInput('s', { score: null })).score).toBeNull()
  })
  it('accepte une note de 0', () => {
    expect(evaluationSchema.parse(evalInput('s', { score: 0 })).score).toBe(0)
  })
  it('valide une matière et rejette un nom vide ou un objectif hors 0-20', () => {
    expect(subjectSchema.parse({ name: 'Maths', category: 'tronc', color: '#fff' })).toBeTruthy()
    expect(() => subjectSchema.parse({ name: '   ', category: 'tronc', color: '#fff' })).toThrow()
    expect(() => subjectSchema.parse({ name: 'Maths', category: 'tronc', color: '#fff', targetAverage: 21 })).toThrow()
  })
  it('rejette un statut de chapitre ou un niveau de notion inconnu', () => {
    expect(() => chapterSchema.parse({ subjectId: 's', title: 'c', status: 'fini' })).toThrow()
    expect(() => notionSchema.parse({ chapterId: 'c', title: 'n', masteryLevel: 'expert' })).toThrow()
  })
  it('rejette une durée de révision nulle et une date invalide', () => {
    expect(() => revisionSessionSchema.parse({ subjectId: 's', date: '2026-01-01', duration: 0 })).toThrow()
    expect(() => revisionSessionSchema.parse({ subjectId: 's', date: 'nope' })).toThrow()
  })
  it('rejette un type d’objectif inconnu', () => {
    expect(() => objectiveSchema.parse({ type: 'autre', targetValue: 10 })).toThrow()
  })
})

describe('storage : relations', () => {
  it('crée une matière et une évaluation liée', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const e = await repo.createEvaluation(evalInput(s.id))
    expect(e.subjectId).toBe(s.id)
    expect(await repo.getEvaluationsBySubject(s.id)).toHaveLength(1)
  })
  it('refuse une évaluation pour une matière inexistante', async () => {
    const repo = fresh()
    await expect(repo.createEvaluation(evalInput('nope'))).rejects.toThrow()
  })
  it('refuse un chapitre pour une matière inexistante', async () => {
    const repo = fresh()
    await expect(repo.createChapter({ subjectId: 'nope', title: 'c', status: 'not_started' })).rejects.toThrow()
  })
  it('refuse une notion pour un chapitre inexistant', async () => {
    const repo = fresh()
    await expect(repo.createNotion({ chapterId: 'nope', title: 'n', masteryLevel: 'learning' })).rejects.toThrow()
  })
  it('refuse une évaluation liée à un chapitre inexistant', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    await expect(repo.createEvaluation(evalInput(s.id, { chapterId: 'nope' }))).rejects.toThrow()
  })
  it('refuse une évaluation liée à un chapitre d’une autre matière', async () => {
    const repo = fresh()
    const maths = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const physique = await repo.createSubject({ name: 'Physique', category: 'tronc', color: '#fff' })
    const chap = await repo.createChapter({ subjectId: physique.id, title: 'Optique', status: 'in_progress' })
    await expect(repo.createEvaluation(evalInput(maths.id, { chapterId: chap.id }))).rejects.toThrow()
  })
  it('refuse une séance de révision liée à un chapitre d’une autre matière', async () => {
    const repo = fresh()
    const maths = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const physique = await repo.createSubject({ name: 'Physique', category: 'tronc', color: '#fff' })
    const chap = await repo.createChapter({ subjectId: physique.id, title: 'Optique', status: 'in_progress' })
    await expect(repo.createRevisionSession({ subjectId: maths.id, chapterId: chap.id, date: '2026-01-01' })).rejects.toThrow()
  })
  it('un chapitre ne peut pas changer de matière', async () => {
    const repo = fresh()
    const a = await repo.createSubject({ name: 'A', category: 'tronc', color: '#fff' })
    const b = await repo.createSubject({ name: 'B', category: 'tronc', color: '#fff' })
    const chap = await repo.createChapter({ subjectId: a.id, title: 'c', status: 'not_started' })
    await expect(repo.updateChapter(chap.id, { subjectId: b.id })).rejects.toThrow()
  })
  it('modifie une note et met à jour la date de modification', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const e = await repo.createEvaluation(evalInput(s.id))
    const u = await repo.updateEvaluation(e.id, { score: 18 })
    expect(u.score).toBe(18)
    expect(u.title).toBe('DS1')
    expect(u.createdAt).toBe(e.createdAt)
  })
  it('supprime une évaluation', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const e = await repo.createEvaluation(evalInput(s.id))
    await repo.deleteEvaluation(e.id)
    expect(await repo.getEvaluations()).toHaveLength(0)
  })
})

describe('storage : suppressions', () => {
  it('deleteSubject supprime tout ce qui dépend de la matière et renvoie le détail', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const other = await repo.createSubject({ name: 'Autre', category: 'tronc', color: '#fff' })
    const chap = await repo.createChapter({ subjectId: s.id, title: 'Suites', status: 'in_progress' })
    await repo.createNotion({ chapterId: chap.id, title: 'Limite', masteryLevel: 'learning' })
    await repo.createEvaluation(evalInput(s.id, { chapterId: chap.id }))
    await repo.createEvaluation(evalInput(other.id))
    await repo.createRevisionSession({ subjectId: s.id, chapterId: chap.id, date: '2026-01-02' })
    await repo.createObjective({ type: 'subject_average', subjectId: s.id, targetValue: 15 })

    const impact = await repo.deleteSubject(s.id)
    expect(impact).toEqual({ evaluations: 1, chapters: 1, notions: 1, revisionSessions: 1, objectives: 1 })
    expect(await repo.getSubject(s.id)).toBeNull()
    expect(await repo.getChapters()).toHaveLength(0)
    expect(await repo.getNotions()).toHaveLength(0)
    expect(await repo.getRevisionSessions()).toHaveLength(0)
    expect(await repo.getObjectives()).toHaveLength(0)
    // les données des autres matières sont intactes
    expect(await repo.getEvaluations()).toHaveLength(1)
    expect(await repo.getSubject(other.id)).not.toBeNull()
  })
  it('getSubjectImpact annonce la même chose sans rien supprimer', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const chap = await repo.createChapter({ subjectId: s.id, title: 'Suites', status: 'in_progress' })
    await repo.createNotion({ chapterId: chap.id, title: 'Limite', masteryLevel: 'learning' })
    await repo.createEvaluation(evalInput(s.id))
    const before = await repo.getSubjectImpact(s.id)
    expect(before).toEqual({ evaluations: 1, chapters: 1, notions: 1, revisionSessions: 0, objectives: 0 })
    expect(await repo.getSubject(s.id)).not.toBeNull()
    expect(await repo.getEvaluations()).toHaveLength(1)
  })
  it('deleteChapter supprime les notions mais détache évaluations et séances (sans orphelins)', async () => {
    const repo = fresh()
    const s = await repo.createSubject({ name: 'Maths', category: 'tronc', color: '#fff' })
    const chap = await repo.createChapter({ subjectId: s.id, title: 'Suites', status: 'in_progress' })
    await repo.createNotion({ chapterId: chap.id, title: 'Limite', masteryLevel: 'learning' })
    const e = await repo.createEvaluation(evalInput(s.id, { chapterId: chap.id }))
    const r = await repo.createRevisionSession({ subjectId: s.id, chapterId: chap.id, date: '2026-01-02' })

    expect(await repo.getChapterImpact(chap.id)).toEqual({ notions: 1, evaluations: 1, revisionSessions: 1 })
    const impact = await repo.deleteChapter(chap.id)
    expect(impact).toEqual({ notions: 1, evaluations: 1, revisionSessions: 1 })

    expect(await repo.getChapters()).toHaveLength(0)
    expect(await repo.getNotions()).toHaveLength(0)
    const evals = await repo.getEvaluations()
    expect(evals).toHaveLength(1)
    expect(evals[0].id).toBe(e.id)
    expect(evals[0].chapterId).toBeNull()
    const sessions = await repo.getRevisionSessions()
    expect(sessions).toHaveLength(1)
    expect(sessions[0].id).toBe(r.id)
    expect(sessions[0].chapterId).toBeNull()
  })
})

describe('storage : réglages', () => {
  it('enregistre et relit les réglages, poids des matières compris', async () => {
    const repo = fresh()
    expect(await repo.getSettings()).toBeNull()
    await repo.saveSettings({
      theme: 'dark',
      schoolYear: '2026-2027',
      dashboardPreferences: {},
      calculationPreferences: { generalAverageMode: 'weighted', subjectWeights: { a: 4 } },
    })
    const s = await repo.getSettings()
    expect(s?.calculationPreferences.generalAverageMode).toBe('weighted')
    expect(s?.calculationPreferences.subjectWeights).toEqual({ a: 4 })
  })
})

describe('storage : planning', () => {
  it('enregistre et relit le planning (bac, emploi du temps, évaluations)', async () => {
    const repo = fresh()
    expect(await repo.getPlanner()).toBeNull()
    const planner = emptyPlanner()
    planner.bac.examGrades = { frenchWritten: 14 }
    planner.schedule = [{ id: 'k1', weekday: 2, start: '08:00', end: '10:00', label: 'Maths' }]
    await repo.savePlanner(planner)
    expect(await repo.getPlanner()).toEqual(planner)
    planner.bac.examGrades = { frenchWritten: 15 }
    await repo.savePlanner(planner)
    expect((await repo.getPlanner())?.bac.examGrades.frenchWritten).toBe(15)
  })
})
