import { describe, expect, it } from 'vitest'
import { parseReply, resolveAction } from '../services/assistant/actions'
import { buildAssistantContext } from '../services/assistant/context'
import { executeResolved } from '../services/assistant/execute'
import type { AppData } from '../app/providers/appDataContext'

const T = '2026-12-02T08:00:00.000Z'
const TODAY = '2026-12-02'

function data(): AppData {
  return {
    subjects: [
      { id: 's-math', name: 'Maths', category: 'specialite', color: '#38bdf8', targetAverage: 15, isArchived: false, createdAt: T, updatedAt: T },
      { id: 's-old', name: 'Archivée', category: 'autre', color: '#38bdf8', targetAverage: null, isArchived: true, createdAt: T, updatedAt: T },
    ],
    evaluations: [{ id: 'e1', subjectId: 's-math', title: 'DS 1', score: 12, maxScore: 20, coefficient: 2, type: 'DS', date: '2026-11-20', chapterId: null, comment: null, createdAt: T, updatedAt: T }],
    chapters: [{ id: 'c1', subjectId: 's-math', title: 'Fonctions', description: null, status: 'in_progress', startDate: null, endDate: null, createdAt: T, updatedAt: T }],
    notions: [],
    revisionSessions: [],
    objectives: [],
    settings: null,
    planner: {
      bac: { examGrades: {}, premiereAverages: {}, terminaleOverrides: {}, subjectMapping: {}, coefficientOverrides: {} },
      schedule: [{ id: 'sl', weekday: 4, start: '08:00', end: '10:00', label: 'Maths' }] as never,
      prefs: {} as never,
      exams: [{ id: 'x1', subjectId: 's-math', title: 'DS probas', date: '2026-12-10', chapterIds: ['c1'], notionIds: [] }],
      planItems: [
        { id: 'p1', examId: 'x1', chapterId: 'c1', notionIds: [], date: '2026-12-03', start: '18:00', end: '19:00', status: 'proposed', recap: false },
        { id: 'p2', examId: 'x1', chapterId: 'c1', notionIds: [], date: '2026-12-04', start: '18:00', end: '19:00', status: 'accepted', recap: false },
      ],
    },
  }
}

describe('parseReply', () => {
  it('extrait les actions valides et retire les balises du texte', () => {
    const r = parseReply('Ok !\n<action>{"type":"delete_plan_item","item":"p1"}</action>\nFait.')
    expect(r.actions).toEqual([{ type: 'delete_plan_item', item: 'P1' }])
    expect(r.text).not.toContain('<action>')
    expect(r.rejected).toBe(0)
  })
  it('ignore le JSON cassé ou inconnu', () => {
    const r = parseReply('<action>{pas du json}</action><action>{"type":"drop_database"}</action>salut')
    expect(r.actions).toEqual([])
    expect(r.rejected).toBe(2)
    expect(r.text).toBe('salut')
  })
  it('accepte les nombres écrits en texte et limite à 5 actions', () => {
    const one = '<action>{"type":"log_revision","subject":"S1","minutes":"45,5"}</action>'
    const r = parseReply(one.repeat(7))
    expect(r.actions.length).toBe(5)
    expect(r.rejected).toBe(2)
    expect(r.actions[0]).toMatchObject({ minutes: 45.5 })
  })
})

describe('buildAssistantContext', () => {
  it('donne des références courtes et ignore les matières archivées', () => {
    const c = buildAssistantContext(data(), TODAY)
    expect(c.refs.subjects.get('S1')).toBe('s-math')
    expect(c.refs.subjects.size).toBe(1)
    expect(c.refs.items.get('P1')).toBe('p1')
    expect(c.refs.exams.get('E1')).toBe('x1')
    expect(c.text).toContain('DS probas')
    expect(c.text).not.toContain('Archivée')
    expect(c.text).toContain('mercredi')
  })
})

describe('resolveAction', () => {
  const d = data()
  const refs = buildAssistantContext(d, TODAY).refs
  const resolve = (a: Parameters<typeof resolveAction>[0]) => resolveAction(a, refs, d, TODAY)

  it('refuse une référence inconnue', () => {
    expect(resolve({ type: 'delete_plan_item', item: 'P9' }).ok).toBe(false)
    expect(resolve({ type: 'log_revision', subject: 'S9', minutes: 30 }).ok).toBe(false)
  })
  it('déplace une séance si le créneau est libre', () => {
    expect(resolve({ type: 'move_plan_item', item: 'P1', date: '2026-12-05', start: '10:00', end: '11:00' }).ok).toBe(true)
  })
  it('refuse un déplacement sur un cours, sur une autre séance, dans le passé ou après l’éval', () => {
    // jeudi 2026-12-03 : cours 08:00-10:00
    expect(resolve({ type: 'move_plan_item', item: 'P1', date: '2026-12-03', start: '09:00', end: '10:00' }).ok).toBe(false)
    expect(resolve({ type: 'move_plan_item', item: 'P1', date: '2026-12-04', start: '18:30', end: '19:30' }).ok).toBe(false)
    expect(resolve({ type: 'move_plan_item', item: 'P1', date: '2026-12-01', start: '18:00', end: '19:00' }).ok).toBe(false)
    expect(resolve({ type: 'move_plan_item', item: 'P1', date: '2026-12-10', start: '18:00', end: '19:00' }).ok).toBe(false)
  })
  it('valide une révision faite et refuse le futur ou une durée absurde', () => {
    expect(resolve({ type: 'log_revision', subject: 'S1', chapter: 'C1', minutes: 30 }).ok).toBe(true)
    expect(resolve({ type: 'log_revision', subject: 'S1', date: '2026-12-09', minutes: 30 }).ok).toBe(false)
    expect(resolve({ type: 'log_revision', subject: 'S1', minutes: 5000 }).ok).toBe(false)
  })
  it('valide une note et refuse une note au-dessus du barème', () => {
    const ok = resolve({ type: 'add_evaluation', subject: 'S1', title: 'DS', score: 14, max: 20 })
    expect(ok.ok).toBe(true)
    expect(resolve({ type: 'add_evaluation', subject: 'S1', title: 'DS', score: 25, max: 20 }).ok).toBe(false)
  })
  it('utilise le coefficient habituel de la matière', () => {
    const d2 = data()
    d2.subjects[0]!.defaultCoefficient = 4
    const r = resolveAction({ type: 'add_evaluation', subject: 'S1', title: 'DS', score: 10 }, refs, d2, TODAY)
    expect(r.ok && r.resolved.kind === 'add_evaluation' && r.resolved.input.coefficient).toBe(4)
  })
  it('valide une éval à venir, refuse une date passée', () => {
    expect(resolve({ type: 'add_exam', subject: 'S1', title: 'DS', date: '2026-12-20' }).ok).toBe(true)
    expect(resolve({ type: 'add_exam', subject: 'S1', title: 'DS', date: '2026-11-20' }).ok).toBe(false)
  })
})

describe('executeResolved', () => {
  function fakeStorage(d: AppData) {
    let planner = JSON.parse(JSON.stringify(d.planner))
    const revisions: { id: string }[] = []
    return {
      get planner() { return planner },
      revisions,
      getPlanner: async () => planner,
      savePlanner: async (p: unknown) => { planner = JSON.parse(JSON.stringify(p)); return planner },
      createRevisionSession: async (i: object) => { const r = { id: `r${revisions.length + 1}`, ...i }; revisions.push(r); return r },
      deleteRevisionSession: async (id: string) => { revisions.splice(revisions.findIndex((r) => r.id === id), 1) },
    }
  }
  const d = data()
  const refs = buildAssistantContext(d, TODAY).refs

  it('déplace puis annule', async () => {
    const st = fakeStorage(d)
    const r = resolveAction({ type: 'move_plan_item', item: 'P1', date: '2026-12-05', start: '10:00', end: '11:00' }, refs, d, TODAY)
    if (!r.ok) throw new Error('attendu ok')
    const undo = await executeResolved(r.resolved, st as never)
    const moved = st.planner.planItems.find((i: { id: string }) => i.id === 'p1')
    expect(moved.date).toBe('2026-12-05')
    expect(moved.status).toBe('accepted')
    await undo()
    const back = st.planner.planItems.find((i: { id: string }) => i.id === 'p1')
    expect(back.date).toBe('2026-12-03')
    expect(back.status).toBe('proposed')
  })
  it('supprime puis annule', async () => {
    const st = fakeStorage(d)
    const r = resolveAction({ type: 'delete_plan_item', item: 'P2' }, refs, d, TODAY)
    if (!r.ok) throw new Error('attendu ok')
    const undo = await executeResolved(r.resolved, st as never)
    expect(st.planner.planItems.length).toBe(1)
    await undo()
    expect(st.planner.planItems.length).toBe(2)
  })
  it('refuse de déplacer si le planning a changé entre-temps', async () => {
    const st = fakeStorage(d)
    const r = resolveAction({ type: 'move_plan_item', item: 'P1', date: '2026-12-04', start: '20:00', end: '21:00' }, refs, d, TODAY)
    if (!r.ok) throw new Error('attendu ok')
    st.planner.planItems.push({ id: 'p9', examId: 'x1', chapterId: null, notionIds: [], date: '2026-12-04', start: '20:00', end: '21:00', status: 'accepted', recap: false })
    await expect(executeResolved(r.resolved, st as never)).rejects.toThrow()
  })
  it('note une révision puis annule', async () => {
    const st = fakeStorage(d)
    const r = resolveAction({ type: 'log_revision', subject: 'S1', minutes: 30 }, refs, d, TODAY)
    if (!r.ok) throw new Error('attendu ok')
    const undo = await executeResolved(r.resolved, st as never)
    expect(st.revisions.length).toBe(1)
    await undo()
    expect(st.revisions.length).toBe(0)
  })
})
