/* eslint-disable @typescript-eslint/no-explicit-any */
import { z } from 'zod'
import type { StorageRepository } from '../storage'

const SCHEMA_VERSION = 1

const subjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string(),
  color: z.string().min(1),
  targetAverage: z.number().nullable(),
  isArchived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
const evaluationSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(1),
  score: z.number().nullable(),
  maxScore: z.number().positive(),
  coefficient: z.number().positive(),
  type: z.string(),
  date: z.string(),
  chapterId: z.string().nullable(),
  comment: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
const chapterSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable(),
  status: z.string(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
const notionSchema = z.object({
  id: z.string().min(1),
  chapterId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable(),
  masteryLevel: z.string(),
  lastReviewedAt: z.string().nullable(),
  comment: z.string().nullable(),
})
const revisionSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1),
  chapterId: z.string().nullable(),
  date: z.string(),
  duration: z.number().nullable(),
  comment: z.string().nullable(),
  masteryBefore: z.string().nullable(),
  masteryAfter: z.string().nullable(),
})
const objectiveSchema = z.object({
  id: z.string().min(1),
  type: z.string(),
  subjectId: z.string().nullable(),
  targetValue: z.number(),
  deadline: z.string().nullable(),
  status: z.string(),
})
const settingsSchema = z.object({
  theme: z.literal('dark'),
  schoolYear: z.string(),
  dashboardPreferences: z.record(z.string(), z.unknown()),
  calculationPreferences: z.object({ generalAverageMode: z.enum(['simple', 'weighted']) }),
}).nullable()

export const backupSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  exportedAt: z.string(),
  subjects: z.array(subjectSchema),
  evaluations: z.array(evaluationSchema),
  chapters: z.array(chapterSchema),
  notions: z.array(notionSchema),
  revisionSessions: z.array(revisionSchema),
  objectives: z.array(objectiveSchema),
  settings: settingsSchema,
})

export function migrateBackup(raw: any) {
  const r = raw as any
  if (!r || r.schemaVersion !== SCHEMA_VERSION) throw new Error('Version de schéma inconnue')
  return r
}

export async function exportBackup(repo: StorageRepository) {
  const [subjects, evaluations, chapters, notions, revisionSessions, objectives] = await Promise.all([
    repo.getSubjects(), repo.getEvaluations(), repo.getChapters(), repo.getNotions(), repo.getRevisionSessions(), repo.getObjectives(),
  ])
  const settings = await repo.getSettings()
  return { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), subjects, evaluations, chapters, notions, revisionSessions, objectives, settings }
}

function integrity(data: any): string[] {
  const problems: string[] = []
  const subjectIds = new Set(data.subjects.map((s: any) => s.id))
  const chapterIds = new Set(data.chapters.map((c: any) => c.id))
  // uniqueness
  for (const arr of [data.subjects, data.evaluations, data.chapters, data.notions, data.revisionSessions, data.objectives]) {
    const ids = arr.map((x: any) => x.id)
    if (new Set(ids).size !== ids.length) problems.push('id dupliqué')
  }
  for (const e of data.evaluations) {
    if (!subjectIds.has(e.subjectId)) problems.push('evaluation.subjectId inconnu')
    if (e.chapterId && !chapterIds.has(e.chapterId)) problems.push('evaluation.chapterId inconnu')
    if (e.score !== null && e.score < 0) problems.push('score négatif')
  }
  for (const c of data.chapters) {
    if (!subjectIds.has(c.subjectId)) problems.push('chapter.subjectId inconnu')
  }
  for (const n of data.notions) {
    if (!chapterIds.has(n.chapterId)) problems.push('notion.chapterId inconnu')
  }
  for (const r of data.revisionSessions) {
    if (!subjectIds.has(r.subjectId)) problems.push('revision.subjectId inconnu')
    if (r.chapterId && !chapterIds.has(r.chapterId)) problems.push('revision.chapterId inconnu')
  }
  for (const o of data.objectives) {
    if (o.subjectId && !subjectIds.has(o.subjectId)) problems.push('objective.subjectId inconnu')
  }
  return problems.slice(0, 10)
}

export async function importBackup(repo: StorageRepository, raw: any) {
  migrateBackup(raw)
  const parsed = backupSchema.safeParse(raw)
  if (!parsed.success) throw new Error('Fichier de sauvegarde invalide')
  const data = parsed.data
  const problems = integrity(data)
  if (problems.length) throw new Error(problems.join('; '))
  await repo.replaceAll(data as any)
  return true
}
