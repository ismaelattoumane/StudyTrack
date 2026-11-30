import { z } from 'zod'
import type { StorageRepository } from '../storage'
import {
  isoDate,
  subjectSchema,
  evaluationSchema,
  chapterSchema,
  notionSchema,
  revisionSessionSchema,
  objectiveSchema,
  objectiveStatusEnum,
  masteryLevelEnum,
  settingsSchema,
  plannerDataSchema,
} from '../../types/schemas'

/** Version du format de sauvegarde. À incrémenter à chaque changement incompatible (et ajouter une migration). */
export const SCHEMA_VERSION = 2

const id = z.string().min(1)

// Un enregistrement sauvegardé = le schéma de saisie, avec id, dates techniques et champs optionnels devenus « nullable ».
const subjectRecord = subjectSchema.extend({
  id,
  targetAverage: z.number().min(0).max(20).nullable(),
  isArchived: z.boolean(),
  createdAt: isoDate,
  updatedAt: isoDate,
})
const evaluationRecord = evaluationSchema.extend({
  id,
  score: z.number().min(0, 'La note ne peut pas être négative').nullable(),
  chapterId: z.string().nullable(),
  comment: z.string().nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
})
const chapterRecord = chapterSchema.extend({
  id,
  description: z.string().nullable(),
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
})
const notionRecord = notionSchema.extend({
  id,
  description: z.string().nullable(),
  lastReviewedAt: isoDate.nullable(),
  comment: z.string().nullable(),
})
const revisionRecord = revisionSessionSchema.extend({
  id,
  chapterId: z.string().nullable(),
  duration: z.number().positive().nullable(),
  comment: z.string().nullable(),
  masteryBefore: masteryLevelEnum.nullable(),
  masteryAfter: masteryLevelEnum.nullable(),
})
const objectiveRecord = objectiveSchema.extend({
  id,
  subjectId: z.string().nullable(),
  deadline: isoDate.nullable(),
  status: objectiveStatusEnum,
})

export const backupSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  exportedAt: z.string(),
  subjects: z.array(subjectRecord),
  evaluations: z.array(evaluationRecord),
  chapters: z.array(chapterRecord),
  notions: z.array(notionRecord),
  revisionSessions: z.array(revisionRecord),
  objectives: z.array(objectiveRecord),
  settings: settingsSchema.nullable(),
  planner: plannerDataSchema.nullable(),
})

export type BackupFile = z.infer<typeof backupSchema>

export interface BackupSummary {
  subjects: number
  evaluations: number
  chapters: number
  notions: number
  revisionSessions: number
  objectives: number
  exams: number
  scheduleSlots: number
  exportedAt: string
}

export function summarizeBackup(data: BackupFile): BackupSummary {
  return {
    subjects: data.subjects.length,
    evaluations: data.evaluations.length,
    chapters: data.chapters.length,
    notions: data.notions.length,
    revisionSessions: data.revisionSessions.length,
    objectives: data.objectives.length,
    exams: data.planner?.exams.length ?? 0,
    scheduleSlots: data.planner?.schedule.length ?? 0,
    exportedAt: data.exportedAt,
  }
}

/**
 * Met un fichier ancien au format courant.
 * v1 -> v2 : ajout du planning (bac, emploi du temps, évaluations à venir), absent des anciennes sauvegardes.
 * Une version plus récente ou inconnue est refusée explicitement.
 */
export function migrateBackup(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error("Fichier de sauvegarde invalide : ce n'est pas un export StudyTrack")
  }
  const version = (raw as { schemaVersion?: unknown }).schemaVersion
  if (version === SCHEMA_VERSION) return raw
  if (version === 1) return { ...(raw as Record<string, unknown>), schemaVersion: SCHEMA_VERSION, planner: null }
  if (typeof version === 'number' && version > SCHEMA_VERSION) {
    throw new Error(`Cette sauvegarde (version ${version}) provient d'une version plus récente de StudyTrack`)
  }
  throw new Error('Version de sauvegarde inconnue')
}

export async function exportBackup(repo: StorageRepository): Promise<BackupFile> {
  const [subjects, evaluations, chapters, notions, revisionSessions, objectives, settings, planner] = await Promise.all([
    repo.getSubjects(),
    repo.getEvaluations(),
    repo.getChapters(),
    repo.getNotions(),
    repo.getRevisionSessions(),
    repo.getObjectives(),
    repo.getSettings(),
    repo.getPlanner(),
  ])
  return { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), subjects, evaluations, chapters, notions, revisionSessions, objectives, settings, planner }
}

/** Contrôle l'intégrité référentielle ; renvoie au plus 10 problèmes lisibles. */
export function checkIntegrity(d: BackupFile): string[] {
  const problems: string[] = []
  const add = (message: string) => {
    if (problems.length < 10) problems.push(message)
  }

  const collections: [string, { id: string }[]][] = [
    ['matières', d.subjects],
    ['évaluations', d.evaluations],
    ['chapitres', d.chapters],
    ['notions', d.notions],
    ['séances de révision', d.revisionSessions],
    ['objectifs', d.objectives],
  ]
  for (const [label, items] of collections) {
    const seen = new Set<string>()
    for (const item of items) {
      if (seen.has(item.id)) add(`identifiant en double dans les ${label} : ${item.id}`)
      seen.add(item.id)
    }
  }

  const subjectIds = new Set(d.subjects.map((s) => s.id))
  const chapterById = new Map(d.chapters.map((c) => [c.id, c]))

  for (const c of d.chapters) {
    if (!subjectIds.has(c.subjectId)) add(`le chapitre « ${c.title} » pointe vers une matière inexistante`)
  }
  for (const n of d.notions) {
    if (!chapterById.has(n.chapterId)) add(`la notion « ${n.title} » pointe vers un chapitre inexistant`)
  }
  for (const e of d.evaluations) {
    if (!subjectIds.has(e.subjectId)) add(`l'évaluation « ${e.title} » pointe vers une matière inexistante`)
    if (e.chapterId) {
      const ch = chapterById.get(e.chapterId)
      if (!ch) add(`l'évaluation « ${e.title} » pointe vers un chapitre inexistant`)
      else if (ch.subjectId !== e.subjectId) add(`l'évaluation « ${e.title} » est liée à un chapitre d'une autre matière`)
    }
  }
  for (const r of d.revisionSessions) {
    if (!subjectIds.has(r.subjectId)) add(`une séance de révision du ${r.date} pointe vers une matière inexistante`)
    if (r.chapterId) {
      const ch = chapterById.get(r.chapterId)
      if (!ch) add(`une séance de révision du ${r.date} pointe vers un chapitre inexistant`)
      else if (ch.subjectId !== r.subjectId) add(`une séance de révision du ${r.date} est liée à un chapitre d'une autre matière`)
    }
  }
  for (const o of d.objectives) {
    if (o.subjectId && !subjectIds.has(o.subjectId)) add('un objectif pointe vers une matière inexistante')
  }
  if (d.planner) {
    const examIds = new Set<string>()
    for (const x of d.planner.exams) {
      if (examIds.has(x.id)) add(`identifiant en double dans les évaluations à venir : ${x.id}`)
      examIds.add(x.id)
      if (!subjectIds.has(x.subjectId)) add(`l'évaluation à venir « ${x.title} » pointe vers une matière inexistante`)
      for (const c of x.chapterIds) {
        const ch = chapterById.get(c)
        if (!ch) add(`l'évaluation à venir « ${x.title} » pointe vers un chapitre inexistant`)
        else if (ch.subjectId !== x.subjectId) add(`l'évaluation à venir « ${x.title} » est liée à un chapitre d'une autre matière`)
      }
    }
    for (const i of d.planner.planItems) {
      if (!examIds.has(i.examId)) add(`une séance planifiée le ${i.date} pointe vers une évaluation à venir inexistante`)
    }
  }
  return problems
}

/** Lit le texte d'un fichier .json et le valide. Lève une Error au message lisible. */
export function parseBackupText(text: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error("Le fichier n'est pas un JSON valide")
  }
  return validateBackup(raw)
}

/** Valide complètement un fichier (version, format, intégrité) sans rien écrire. Lève une Error au message lisible. */
export function validateBackup(raw: unknown): BackupFile {
  const migrated = migrateBackup(raw)
  const parsed = backupSchema.safeParse(migrated)
  if (!parsed.success) {
    const details = parsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.map(String).join('.') || 'fichier'} : ${i.message}`)
      .join(' ; ')
    throw new Error(`Fichier de sauvegarde invalide (${details})`)
  }
  const problems = checkIntegrity(parsed.data)
  if (problems.length > 0) throw new Error(`Sauvegarde incohérente : ${problems.join(' ; ')}`)
  return parsed.data
}

/** Valide puis remplace toutes les données en une seule transaction. En cas d'échec, rien n'est modifié. */
export async function importBackup(repo: StorageRepository, raw: unknown): Promise<BackupSummary> {
  const data = validateBackup(raw)
  await repo.replaceAll(data)
  return summarizeBackup(data)
}
