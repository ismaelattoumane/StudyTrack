import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Subject, Evaluation, Chapter, Notion, RevisionSession, Objective, Settings } from '../types'
import type { PlannerData } from '../types/planner'
import type { SubjectInput, EvaluationInput, ChapterInput, NotionInput, RevisionSessionInput, ObjectiveInput, SettingsInput } from '../types/schemas'
import type { StorageRepository, SubjectDeletionImpact, ChapterDeletionImpact, BackupData } from './storage'

interface StudyTrackDB extends DBSchema {
  subjects: { key: string; value: Subject; indexes: { 'by-name': string } }
  evaluations: { key: string; value: Evaluation; indexes: { 'by-subject': string; 'by-chapter': string } }
  chapters: { key: string; value: Chapter; indexes: { 'by-subject': string } }
  notions: { key: string; value: Notion; indexes: { 'by-chapter': string } }
  revisionSessions: { key: string; value: RevisionSession; indexes: { 'by-subject': string } }
  objectives: { key: string; value: Objective; indexes: { 'by-subject': string } }
  settings: { key: string; value: Settings }
  planner: { key: string; value: PlannerRecord }
}

/** Le planning est stocké comme un seul document, de clé fixe. */
type PlannerRecord = PlannerData & { id: 'main' }

const DEFAULT_DB_NAME = 'StudyTrack'
const DB_VERSION = 3
const ALL_STORES = ['subjects', 'evaluations', 'chapters', 'notions', 'revisionSessions', 'objectives', 'settings', 'planner'] as const

function newId() {
  return crypto.randomUUID()
}
function now() {
  return new Date().toISOString()
}

export class IndexedDBStorage implements StorageRepository {
  private readonly dbName: string
  private dbPromise: Promise<IDBPDatabase<StudyTrackDB>> | null = null

  constructor(dbName = DEFAULT_DB_NAME) {
    this.dbName = dbName
  }

  private getDB(): Promise<IDBPDatabase<StudyTrackDB>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<StudyTrackDB>(this.dbName, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('subjects')) {
            const s = db.createObjectStore('subjects', { keyPath: 'id' })
            s.createIndex('by-name', 'name')
          }
          if (!db.objectStoreNames.contains('evaluations')) {
            const e = db.createObjectStore('evaluations', { keyPath: 'id' })
            e.createIndex('by-subject', 'subjectId')
            e.createIndex('by-chapter', 'chapterId')
          }
          if (!db.objectStoreNames.contains('chapters')) {
            const c = db.createObjectStore('chapters', { keyPath: 'id' })
            c.createIndex('by-subject', 'subjectId')
          }
          if (!db.objectStoreNames.contains('notions')) {
            const n = db.createObjectStore('notions', { keyPath: 'id' })
            n.createIndex('by-chapter', 'chapterId')
          }
          if (!db.objectStoreNames.contains('revisionSessions')) {
            const r = db.createObjectStore('revisionSessions', { keyPath: 'id' })
            r.createIndex('by-subject', 'subjectId')
          }
          if (!db.objectStoreNames.contains('objectives')) {
            const o = db.createObjectStore('objectives', { keyPath: 'id' })
            o.createIndex('by-subject', 'subjectId')
          }
          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'theme' })
          }
          if (!db.objectStoreNames.contains('planner')) {
            db.createObjectStore('planner', { keyPath: 'id' })
          }
        },
      }).catch((err) => {
        // Permet de retenter à l'appel suivant au lieu de garder une promesse rejetée.
        this.dbPromise = null
        throw err
      })
    }
    return this.dbPromise
  }

  /** Vérifie qu'un chapitre existe et appartient bien à la matière indiquée. */
  private async assertChapterOfSubject(db: IDBPDatabase<StudyTrackDB>, chapterId: string, subjectId: string) {
    const c = await db.get('chapters', chapterId)
    if (!c) throw new Error('Chapter not found')
    if (c.subjectId !== subjectId) throw new Error('Chapter belongs to another subject')
  }

  // ---------- Subjects ----------
  async getSubjects() {
    const db = await this.getDB()
    return db.getAllFromIndex('subjects', 'by-name')
  }
  async getSubject(id: string) {
    const db = await this.getDB()
    return (await db.get('subjects', id)) ?? null
  }
  async createSubject(data: SubjectInput) {
    const db = await this.getDB()
    const t = now()
    const s: Subject = {
      id: newId(),
      name: data.name.trim(),
      category: data.category,
      color: data.color,
      targetAverage: data.targetAverage ?? null,
      defaultCoefficient: data.defaultCoefficient ?? null,
      isArchived: data.isArchived ?? false,
      createdAt: t,
      updatedAt: t,
    }
    await db.put('subjects', s)
    return s
  }
  async updateSubject(id: string, data: Partial<SubjectInput>) {
    const db = await this.getDB()
    const e = await db.get('subjects', id)
    if (!e) throw new Error('Subject not found')
    const u: Subject = {
      ...e,
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.color !== undefined ? { color: data.color } : {}),
      ...(data.targetAverage !== undefined ? { targetAverage: data.targetAverage ?? null } : {}),
      ...(data.defaultCoefficient !== undefined ? { defaultCoefficient: data.defaultCoefficient ?? null } : {}),
      ...(data.isArchived !== undefined ? { isArchived: data.isArchived } : {}),
      updatedAt: now(),
    }
    await db.put('subjects', u)
    return u
  }
  async getSubjectImpact(id: string): Promise<SubjectDeletionImpact> {
    const db = await this.getDB()
    const tx = db.transaction(['chapters', 'evaluations', 'notions', 'revisionSessions', 'objectives'], 'readonly')
    const chapters = await tx.objectStore('chapters').index('by-subject').getAll(id)
    let notions = 0
    for (const c of chapters) notions += (await tx.objectStore('notions').index('by-chapter').count(c.id))
    return {
      evaluations: await tx.objectStore('evaluations').index('by-subject').count(id),
      chapters: chapters.length,
      notions,
      revisionSessions: await tx.objectStore('revisionSessions').index('by-subject').count(id),
      objectives: await tx.objectStore('objectives').index('by-subject').count(id),
    }
  }
  async deleteSubject(id: string): Promise<SubjectDeletionImpact> {
    const db = await this.getDB()
    const tx = db.transaction(['subjects', 'chapters', 'evaluations', 'notions', 'revisionSessions', 'objectives'], 'readwrite')
    const evals = await tx.objectStore('evaluations').index('by-subject').getAll(id)
    const chapters = await tx.objectStore('chapters').index('by-subject').getAll(id)
    const revs = await tx.objectStore('revisionSessions').index('by-subject').getAll(id)
    const objs = await tx.objectStore('objectives').index('by-subject').getAll(id)
    let notionCount = 0
    for (const e of evals) await tx.objectStore('evaluations').delete(e.id)
    for (const c of chapters) {
      const notions = await tx.objectStore('notions').index('by-chapter').getAll(c.id)
      notionCount += notions.length
      for (const n of notions) await tx.objectStore('notions').delete(n.id)
      await tx.objectStore('chapters').delete(c.id)
    }
    for (const r of revs) await tx.objectStore('revisionSessions').delete(r.id)
    for (const o of objs) await tx.objectStore('objectives').delete(o.id)
    await tx.objectStore('subjects').delete(id)
    await tx.done
    return { evaluations: evals.length, chapters: chapters.length, notions: notionCount, revisionSessions: revs.length, objectives: objs.length }
  }

  // ---------- Evaluations ----------
  async getEvaluations() {
    const db = await this.getDB()
    return db.getAll('evaluations')
  }
  async getEvaluationsBySubject(subjectId: string) {
    const db = await this.getDB()
    return db.getAllFromIndex('evaluations', 'by-subject', subjectId)
  }
  async createEvaluation(data: EvaluationInput) {
    const db = await this.getDB()
    const s = await db.get('subjects', data.subjectId)
    if (!s) throw new Error('Subject not found')
    if (data.chapterId) await this.assertChapterOfSubject(db, data.chapterId, data.subjectId)
    const t = now()
    const e: Evaluation = {
      id: newId(),
      subjectId: data.subjectId,
      title: data.title.trim(),
      score: data.score ?? null,
      maxScore: data.maxScore,
      coefficient: data.coefficient,
      type: data.type,
      date: data.date,
      chapterId: data.chapterId ?? null,
      comment: data.comment ?? null,
      classAverage: data.classAverage ?? null,
      classMax: data.classMax ?? null,
      classMin: data.classMin ?? null,
      optional: data.optional ?? false,
      createdAt: t,
      updatedAt: t,
    }
    await db.put('evaluations', e)
    return e
  }
  async updateEvaluation(id: string, data: Partial<EvaluationInput>) {
    const db = await this.getDB()
    const e = await db.get('evaluations', id)
    if (!e) throw new Error('Evaluation not found')
    const u: Evaluation = {
      ...e,
      ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}),
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.score !== undefined ? { score: data.score ?? null } : {}),
      ...(data.maxScore !== undefined ? { maxScore: data.maxScore } : {}),
      ...(data.coefficient !== undefined ? { coefficient: data.coefficient } : {}),
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.date !== undefined ? { date: data.date } : {}),
      ...(data.chapterId !== undefined ? { chapterId: data.chapterId ?? null } : {}),
      ...(data.comment !== undefined ? { comment: data.comment ?? null } : {}),
      ...(data.classAverage !== undefined ? { classAverage: data.classAverage ?? null } : {}),
      ...(data.classMax !== undefined ? { classMax: data.classMax ?? null } : {}),
      ...(data.classMin !== undefined ? { classMin: data.classMin ?? null } : {}),
      ...(data.optional !== undefined ? { optional: data.optional } : {}),
      updatedAt: now(),
    }
    const s = await db.get('subjects', u.subjectId)
    if (!s) throw new Error('Subject not found')
    if (u.chapterId) await this.assertChapterOfSubject(db, u.chapterId, u.subjectId)
    await db.put('evaluations', u)
    return u
  }
  async deleteEvaluation(id: string) {
    const db = await this.getDB()
    await db.delete('evaluations', id)
  }

  // ---------- Chapters ----------
  async getChapters() {
    const db = await this.getDB()
    return db.getAll('chapters')
  }
  async getChaptersBySubject(subjectId: string) {
    const db = await this.getDB()
    return db.getAllFromIndex('chapters', 'by-subject', subjectId)
  }
  async createChapter(data: ChapterInput) {
    const db = await this.getDB()
    const s = await db.get('subjects', data.subjectId)
    if (!s) throw new Error('Subject not found')
    const t = now()
    const c: Chapter = {
      id: newId(),
      subjectId: data.subjectId,
      title: data.title.trim(),
      description: data.description ?? null,
      status: data.status,
      startDate: data.startDate ?? null,
      endDate: data.endDate ?? null,
      createdAt: t,
      updatedAt: t,
    }
    await db.put('chapters', c)
    return c
  }
  async updateChapter(id: string, data: Partial<ChapterInput>) {
    const db = await this.getDB()
    const c = await db.get('chapters', id)
    if (!c) throw new Error('Chapter not found')
    if (data.subjectId !== undefined && data.subjectId !== c.subjectId) {
      throw new Error('A chapter cannot change subject')
    }
    const u: Chapter = {
      ...c,
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.description !== undefined ? { description: data.description ?? null } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.startDate !== undefined ? { startDate: data.startDate ?? null } : {}),
      ...(data.endDate !== undefined ? { endDate: data.endDate ?? null } : {}),
      updatedAt: now(),
    }
    await db.put('chapters', u)
    return u
  }
  async getChapterImpact(id: string): Promise<ChapterDeletionImpact> {
    const db = await this.getDB()
    const tx = db.transaction(['notions', 'evaluations', 'revisionSessions'], 'readonly')
    const sessions = await tx.objectStore('revisionSessions').getAll()
    return {
      notions: await tx.objectStore('notions').index('by-chapter').count(id),
      evaluations: await tx.objectStore('evaluations').index('by-chapter').count(id),
      revisionSessions: sessions.filter((r) => r.chapterId === id).length,
    }
  }
  /** Supprime le chapitre et ses notions ; les évaluations et séances liées sont conservées mais détachées. */
  async deleteChapter(id: string): Promise<ChapterDeletionImpact> {
    const db = await this.getDB()
    const tx = db.transaction(['chapters', 'notions', 'evaluations', 'revisionSessions'], 'readwrite')
    const notions = await tx.objectStore('notions').index('by-chapter').getAll(id)
    const evals = await tx.objectStore('evaluations').index('by-chapter').getAll(id)
    const sessions = (await tx.objectStore('revisionSessions').getAll()).filter((r) => r.chapterId === id)
    for (const n of notions) await tx.objectStore('notions').delete(n.id)
    for (const e of evals) await tx.objectStore('evaluations').put({ ...e, chapterId: null, updatedAt: now() })
    for (const r of sessions) await tx.objectStore('revisionSessions').put({ ...r, chapterId: null })
    await tx.objectStore('chapters').delete(id)
    await tx.done
    return { notions: notions.length, evaluations: evals.length, revisionSessions: sessions.length }
  }

  // ---------- Notions ----------
  async getNotions() {
    const db = await this.getDB()
    return db.getAll('notions')
  }
  async getNotionsByChapter(chapterId: string) {
    const db = await this.getDB()
    return db.getAllFromIndex('notions', 'by-chapter', chapterId)
  }
  async createNotion(data: NotionInput) {
    const db = await this.getDB()
    const c = await db.get('chapters', data.chapterId)
    if (!c) throw new Error('Chapter not found')
    const n: Notion = {
      id: newId(),
      chapterId: data.chapterId,
      title: data.title.trim(),
      description: data.description ?? null,
      masteryLevel: data.masteryLevel,
      lastReviewedAt: data.lastReviewedAt ?? null,
      comment: data.comment ?? null,
    }
    await db.put('notions', n)
    return n
  }
  async updateNotion(id: string, data: Partial<NotionInput>) {
    const db = await this.getDB()
    const n = await db.get('notions', id)
    if (!n) throw new Error('Notion not found')
    if (data.chapterId) {
      const c = await db.get('chapters', data.chapterId)
      if (!c) throw new Error('Chapter not found')
    }
    const u: Notion = {
      ...n,
      ...(data.chapterId !== undefined ? { chapterId: data.chapterId } : {}),
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.description !== undefined ? { description: data.description ?? null } : {}),
      ...(data.masteryLevel !== undefined ? { masteryLevel: data.masteryLevel } : {}),
      ...(data.lastReviewedAt !== undefined ? { lastReviewedAt: data.lastReviewedAt ?? null } : {}),
      ...(data.comment !== undefined ? { comment: data.comment ?? null } : {}),
    }
    await db.put('notions', u)
    return u
  }
  async deleteNotion(id: string) {
    const db = await this.getDB()
    await db.delete('notions', id)
  }

  // ---------- Revision sessions ----------
  async getRevisionSessions() {
    const db = await this.getDB()
    return db.getAll('revisionSessions')
  }
  async createRevisionSession(data: RevisionSessionInput) {
    const db = await this.getDB()
    const s = await db.get('subjects', data.subjectId)
    if (!s) throw new Error('Subject not found')
    if (data.chapterId) await this.assertChapterOfSubject(db, data.chapterId, data.subjectId)
    const r: RevisionSession = {
      id: newId(),
      subjectId: data.subjectId,
      chapterId: data.chapterId ?? null,
      date: data.date,
      duration: data.duration ?? null,
      comment: data.comment ?? null,
      masteryBefore: data.masteryBefore ?? null,
      masteryAfter: data.masteryAfter ?? null,
    }
    await db.put('revisionSessions', r)
    return r
  }
  async deleteRevisionSession(id: string) {
    const db = await this.getDB()
    await db.delete('revisionSessions', id)
  }

  // ---------- Objectives ----------
  async getObjectives() {
    const db = await this.getDB()
    return db.getAll('objectives')
  }
  async createObjective(data: ObjectiveInput) {
    const db = await this.getDB()
    if (data.subjectId) {
      const s = await db.get('subjects', data.subjectId)
      if (!s) throw new Error('Subject not found')
    }
    const o: Objective = {
      id: newId(),
      type: data.type,
      subjectId: data.subjectId ?? null,
      targetValue: data.targetValue,
      deadline: data.deadline ?? null,
      status: data.status ?? 'active',
    }
    await db.put('objectives', o)
    return o
  }
  async updateObjective(id: string, data: Partial<ObjectiveInput>) {
    const db = await this.getDB()
    const o = await db.get('objectives', id)
    if (!o) throw new Error('Objective not found')
    if (data.subjectId) {
      const s = await db.get('subjects', data.subjectId)
      if (!s) throw new Error('Subject not found')
    }
    const u: Objective = {
      ...o,
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.subjectId !== undefined ? { subjectId: data.subjectId ?? null } : {}),
      ...(data.targetValue !== undefined ? { targetValue: data.targetValue } : {}),
      ...(data.deadline !== undefined ? { deadline: data.deadline ?? null } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
    }
    await db.put('objectives', u)
    return u
  }
  async deleteObjective(id: string) {
    const db = await this.getDB()
    await db.delete('objectives', id)
  }

  // ---------- Settings ----------
  async getSettings() {
    const db = await this.getDB()
    const all = await db.getAll('settings')
    return all[0] ?? null
  }
  async saveSettings(data: SettingsInput) {
    const db = await this.getDB()
    const s: Settings = {
      theme: data.theme,
      schoolYear: data.schoolYear,
      dashboardPreferences: data.dashboardPreferences,
      calculationPreferences: data.calculationPreferences,
    }
    await db.put('settings', s)
    return s
  }

  // ---------- Bac, emploi du temps, planning ----------
  async getPlanner() {
    const db = await this.getDB()
    const rec = await db.get('planner', 'main')
    if (!rec) return null
    return { bac: rec.bac, schedule: rec.schedule, prefs: rec.prefs, exams: rec.exams, planItems: rec.planItems }
  }
  async savePlanner(data: PlannerData) {
    const db = await this.getDB()
    await db.put('planner', { ...data, id: 'main' })
    return data
  }

  /**
   * Remplace toutes les données dans une seule transaction.
   * En cas d'erreur à n'importe quel moment, la transaction est annulée et
   * les données existantes restent intactes.
   */
  async replaceAll(data: BackupData) {
    const db = await this.getDB()
    const tx = db.transaction(ALL_STORES, 'readwrite')
    const ops: Promise<unknown>[] = []
    try {
      for (const name of ALL_STORES) ops.push(tx.objectStore(name).clear())
      for (const s of data.subjects) ops.push(tx.objectStore('subjects').put(s))
      for (const c of data.chapters) ops.push(tx.objectStore('chapters').put(c))
      for (const n of data.notions) ops.push(tx.objectStore('notions').put(n))
      for (const e of data.evaluations) ops.push(tx.objectStore('evaluations').put(e))
      for (const r of data.revisionSessions) ops.push(tx.objectStore('revisionSessions').put(r))
      for (const o of data.objectives) ops.push(tx.objectStore('objectives').put(o))
      if (data.settings) ops.push(tx.objectStore('settings').put(data.settings))
      if (data.planner) ops.push(tx.objectStore('planner').put({ ...data.planner, id: 'main' }))
      await Promise.all([...ops, tx.done])
    } catch (err) {
      try {
        tx.abort()
      } catch {
        // la transaction était déjà terminée ou annulée
      }
      await Promise.allSettled([...ops, tx.done])
      throw err
    }
  }
}
