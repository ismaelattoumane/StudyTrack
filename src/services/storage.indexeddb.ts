/* eslint-disable @typescript-eslint/no-explicit-any */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Subject, Evaluation, Chapter, Notion, RevisionSession, Objective, Settings } from '../types'
import type { SubjectInput, EvaluationInput, ChapterInput, NotionInput, RevisionSessionInput, ObjectiveInput, SettingsInput } from '../types/schemas'
import type { StorageRepository, SubjectDeletionImpact } from './storage'

interface StudyTrackDB extends DBSchema {
  subjects: { key: string; value: Subject; indexes: { 'by-name': string } }
  evaluations: { key: string; value: Evaluation; indexes: { 'by-subject': string; 'by-chapter': string } }
  chapters: { key: string; value: Chapter; indexes: { 'by-subject': string } }
  notions: { key: string; value: Notion; indexes: { 'by-chapter': string } }
  revisionSessions: { key: string; value: RevisionSession; indexes: { 'by-subject': string } }
  objectives: { key: string; value: Objective; indexes: { 'by-subject': string } }
  settings: { key: string; value: Settings }
}

const DB_NAME = 'StudyTrack'
const DB_VERSION = 2

function id() { return crypto.randomUUID() }
function now() { return new Date().toISOString() }

async function getDB(): Promise<IDBPDatabase<StudyTrackDB>> {
  return openDB<StudyTrackDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('subjects')) {
        const s = db.createObjectStore('subjects', { keyPath: 'id' }); s.createIndex('by-name', 'name')
      }
      if (!db.objectStoreNames.contains('evaluations')) {
        const e = db.createObjectStore('evaluations', { keyPath: 'id' }); e.createIndex('by-subject', 'subjectId'); e.createIndex('by-chapter', 'chapterId')
      }
      if (!db.objectStoreNames.contains('chapters')) {
        const c = db.createObjectStore('chapters', { keyPath: 'id' }); c.createIndex('by-subject', 'subjectId')
      }
      if (!db.objectStoreNames.contains('notions')) {
        const n = db.createObjectStore('notions', { keyPath: 'id' }); n.createIndex('by-chapter', 'chapterId')
      }
      if (!db.objectStoreNames.contains('revisionSessions')) {
        const r = db.createObjectStore('revisionSessions', { keyPath: 'id' }); r.createIndex('by-subject', 'subjectId')
      }
      if (!db.objectStoreNames.contains('objectives')) {
        const o = db.createObjectStore('objectives', { keyPath: 'id' }); o.createIndex('by-subject', 'subjectId')
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'theme' })
      }
    },
  })
}

export class IndexedDBStorage implements StorageRepository {
  async getSubjects() { const db = await getDB(); return db.getAllFromIndex('subjects', 'by-name') }
  async getSubject(idv: string) { const db = await getDB(); return (await db.get('subjects', idv)) ?? null }
  async createSubject(data: SubjectInput) {
    const db = await getDB()
    const s: Subject = { id: id(), name: data.name.trim(), category: data.category, color: data.color, targetAverage: data.targetAverage ?? null, isArchived: data.isArchived ?? false, createdAt: now(), updatedAt: now() }
    await db.put('subjects', s); return s
  }
  async updateSubject(idv: string, data: Partial<SubjectInput>) {
    const db = await getDB()
    const e = await db.get('subjects', idv); if (!e) throw new Error('Subject not found')
    const u: Subject = { ...e, ...(data.name !== undefined ? { name: data.name.trim() } : {}), ...(data.category !== undefined ? { category: data.category } : {}), ...(data.color !== undefined ? { color: data.color } : {}), ...(data.targetAverage !== undefined ? { targetAverage: data.targetAverage ?? null } : {}), ...(data.isArchived !== undefined ? { isArchived: data.isArchived } : {}), updatedAt: now() }
    await db.put('subjects', u); return u
  }
  async deleteSubject(idv: string) {
    const db = await getDB()
    const evals = await db.getAllFromIndex('evaluations', 'by-subject', idv)
    const chapters = await db.getAllFromIndex('chapters', 'by-subject', idv)
    let notions = 0
    for (const c of chapters) notions += (await db.getAllFromIndex('notions', 'by-chapter', c.id)).length
    const revs = await db.getAllFromIndex('revisionSessions', 'by-subject', idv)
    const objs = await db.getAllFromIndex('objectives', 'by-subject', idv)
    const impact: SubjectDeletionImpact = { evaluations: evals.length, chapters: chapters.length, notions, revisionSessions: revs.length, objectives: objs.length }
    // cascade delete
    for (const e of evals) await db.delete('evaluations', e.id)
    for (const c of chapters) {
      for (const n of await db.getAllFromIndex('notions', 'by-chapter', c.id)) await db.delete('notions', n.id)
      await db.delete('chapters', c.id)
    }
    for (const r of revs) await db.delete('revisionSessions', r.id)
    for (const o of objs) await db.delete('objectives', o.id)
    await db.delete('subjects', idv)
    return impact
  }

  async getEvaluations() { const db = await getDB(); return db.getAll('evaluations') }
  async getEvaluationsBySubject(sid: string) { const db = await getDB(); return db.getAllFromIndex('evaluations', 'by-subject', sid) }
  async createEvaluation(data: EvaluationInput) {
    const db = await getDB()
    const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found')
    if (data.chapterId) { const c = await db.get('chapters', data.chapterId); if (!c) throw new Error('Chapter not found') }
    const e: Evaluation = { id: id(), subjectId: data.subjectId, title: data.title, score: data.score ?? null, maxScore: data.maxScore, coefficient: data.coefficient, type: data.type, date: data.date, chapterId: data.chapterId ?? null, comment: data.comment ?? null, createdAt: now(), updatedAt: now() }
    await db.put('evaluations', e); return e
  }
  async updateEvaluation(idv: string, data: Partial<EvaluationInput>) {
    const db = await getDB()
    const e = await db.get('evaluations', idv); if (!e) throw new Error('Evaluation not found')
    if (data.subjectId) { const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found') }
    if (data.chapterId) { const c = await db.get('chapters', data.chapterId); if (!c) throw new Error('Chapter not found') }
    const u: Evaluation = { ...e, ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}), ...(data.title !== undefined ? { title: data.title } : {}), ...(data.score !== undefined ? { score: data.score ?? null } : {}), ...(data.maxScore !== undefined ? { maxScore: data.maxScore } : {}), ...(data.coefficient !== undefined ? { coefficient: data.coefficient } : {}), ...(data.type !== undefined ? { type: data.type } : {}), ...(data.date !== undefined ? { date: data.date } : {}), ...(data.chapterId !== undefined ? { chapterId: data.chapterId ?? null } : {}), ...(data.comment !== undefined ? { comment: data.comment ?? null } : {}), updatedAt: now() }
    await db.put('evaluations', u); return u
  }
  async deleteEvaluation(idv: string) { const db = await getDB(); await db.delete('evaluations', idv) }

  async getChapters() { const db = await getDB(); return db.getAll('chapters') }
  async getChaptersBySubject(sid: string) { const db = await getDB(); return db.getAllFromIndex('chapters', 'by-subject', sid) }
  async createChapter(data: ChapterInput) {
    const db = await getDB()
    const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found')
    const c: Chapter = { id: id(), subjectId: data.subjectId, title: data.title, description: data.description ?? null, status: data.status, startDate: data.startDate ?? null, endDate: data.endDate ?? null, createdAt: now(), updatedAt: now() }
    await db.put('chapters', c); return c
  }
  async updateChapter(idv: string, data: Partial<ChapterInput>) {
    const db = await getDB()
    const c = await db.get('chapters', idv); if (!c) throw new Error('Chapter not found')
    if (data.subjectId) { const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found') }
    const u: Chapter = { ...c, ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}), ...(data.title !== undefined ? { title: data.title } : {}), ...(data.description !== undefined ? { description: data.description ?? null } : {}), ...(data.status !== undefined ? { status: data.status } : {}), ...(data.startDate !== undefined ? { startDate: data.startDate ?? null } : {}), ...(data.endDate !== undefined ? { endDate: data.endDate ?? null } : {}), updatedAt: now() }
    await db.put('chapters', u); return u
  }
  async deleteChapter(idv: string) {
    const db = await getDB()
    for (const n of await db.getAllFromIndex('notions', 'by-chapter', idv)) await db.delete('notions', n.id)
    await db.delete('chapters', idv)
  }

  async getNotions() { const db = await getDB(); return db.getAll('notions') }
  async getNotionsByChapter(cid: string) { const db = await getDB(); return db.getAllFromIndex('notions', 'by-chapter', cid) }
  async createNotion(data: NotionInput) {
    const db = await getDB()
    const c = await db.get('chapters', data.chapterId); if (!c) throw new Error('Chapter not found')
    const n: Notion = { id: id(), chapterId: data.chapterId, title: data.title, description: data.description ?? null, masteryLevel: data.masteryLevel, lastReviewedAt: data.lastReviewedAt ?? null, comment: data.comment ?? null }
    await db.put('notions', n); return n
  }
  async updateNotion(idv: string, data: Partial<NotionInput>) {
    const db = await getDB()
    const n = await db.get('notions', idv); if (!n) throw new Error('Notion not found')
    if (data.chapterId) { const c = await db.get('chapters', data.chapterId); if (!c) throw new Error('Chapter not found') }
    const u: Notion = { ...n, ...(data.chapterId !== undefined ? { chapterId: data.chapterId } : {}), ...(data.title !== undefined ? { title: data.title } : {}), ...(data.description !== undefined ? { description: data.description ?? null } : {}), ...(data.masteryLevel !== undefined ? { masteryLevel: data.masteryLevel } : {}), ...(data.lastReviewedAt !== undefined ? { lastReviewedAt: data.lastReviewedAt ?? null } : {}), ...(data.comment !== undefined ? { comment: data.comment ?? null } : {}) }
    await db.put('notions', u); return u
  }
  async deleteNotion(idv: string) { const db = await getDB(); await db.delete('notions', idv) }

  async getRevisionSessions() { const db = await getDB(); return db.getAll('revisionSessions') }
  async createRevisionSession(data: RevisionSessionInput) {
    const db = await getDB()
    const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found')
    if (data.chapterId) { const c = await db.get('chapters', data.chapterId); if (!c) throw new Error('Chapter not found') }
    const r: RevisionSession = { id: id(), subjectId: data.subjectId, chapterId: data.chapterId ?? null, date: data.date, duration: data.duration ?? null, comment: data.comment ?? null, masteryBefore: data.masteryBefore ?? null, masteryAfter: data.masteryAfter ?? null }
    await db.put('revisionSessions', r); return r
  }
  async deleteRevisionSession(idv: string) { const db = await getDB(); await db.delete('revisionSessions', idv) }

  async getObjectives() { const db = await getDB(); return db.getAll('objectives') }
  async createObjective(data: ObjectiveInput) {
    const db = await getDB()
    if (data.subjectId) { const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found') }
    const o: Objective = { id: id(), type: data.type, subjectId: data.subjectId ?? null, targetValue: data.targetValue, deadline: data.deadline ?? null, status: data.status ?? 'active' }
    await db.put('objectives', o); return o
  }
  async updateObjective(idv: string, data: Partial<ObjectiveInput>) {
    const db = await getDB()
    const o = await db.get('objectives', idv); if (!o) throw new Error('Objective not found')
    if (data.subjectId) { const s = await db.get('subjects', data.subjectId); if (!s) throw new Error('Subject not found') }
    const u: Objective = { ...o, ...(data.type !== undefined ? { type: data.type } : {}), ...(data.subjectId !== undefined ? { subjectId: data.subjectId ?? null } : {}), ...(data.targetValue !== undefined ? { targetValue: data.targetValue } : {}), ...(data.deadline !== undefined ? { deadline: data.deadline ?? null } : {}), ...(data.status !== undefined ? { status: data.status } : {}) }
    await db.put('objectives', u); return u
  }
  async deleteObjective(idv: string) { const db = await getDB(); await db.delete('objectives', idv) }

  async getSettings() { const db = await getDB(); const all = await db.getAll('settings'); return all[0] ?? null }
  async saveSettings(data: SettingsInput) {
    const db = await getDB()
    const s: Settings = { theme: data.theme, schoolYear: data.schoolYear, dashboardPreferences: data.dashboardPreferences, calculationPreferences: data.calculationPreferences }
    await db.put('settings', s); return s
  }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
  async replaceAll(data: { subjects: any[]; evaluations: any[]; chapters: any[]; notions: any[]; revisionSessions: any[]; objectives: any[]; settings: unknown }) {
    const db = await getDB()
    const tx = db.transaction(["subjects","evaluations","chapters","notions","revisionSessions","objectives","settings"], "readwrite")
    await tx.objectStore("subjects").clear()
    await tx.objectStore("evaluations").clear()
    await tx.objectStore("chapters").clear()
    await tx.objectStore("notions").clear()
    await tx.objectStore("revisionSessions").clear()
    await tx.objectStore("objectives").clear()
    await tx.objectStore("settings").clear()
    for (const s of data.subjects) await tx.objectStore("subjects").put(s)
    for (const c of data.chapters) await tx.objectStore("chapters").put(c)
    for (const n of data.notions) await tx.objectStore("notions").put(n)
    for (const e of data.evaluations) await tx.objectStore("evaluations").put(e)
    for (const r of data.revisionSessions) await tx.objectStore("revisionSessions").put(r)
    for (const o of data.objectives) await tx.objectStore("objectives").put(o)
    if (data.settings) await tx.objectStore("settings").put(data.settings as any)
    await tx.done
  }
}
