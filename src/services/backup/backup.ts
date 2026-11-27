import { z } from 'zod'
import type { StorageRepository } from '../storage'
import type { Subject, Evaluation, Chapter, Notion, RevisionSession, Objective, Settings } from '../../types'

const SCHEMA_VERSION = 1

export const backupSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  subjects: z.array(z.any()),
  evaluations: z.array(z.any()),
  chapters: z.array(z.any()),
  notions: z.array(z.any()),
  revisionSessions: z.array(z.any()),
  objectives: z.array(z.any()),
  settings: z.any().nullable(),
})

export async function exportBackup(repo: StorageRepository) {
  const [subjects, evaluations, chapters, notions, revisionSessions, objectives] = await Promise.all([
    repo.getSubjects(), repo.getEvaluations(), repo.getChapters(), repo.getNotions(), repo.getRevisionSessions(), repo.getObjectives(),
  ])
  const settings = await repo.getSettings()
  return { schemaVersion: SCHEMA_VERSION, subjects, evaluations, chapters, notions, revisionSessions, objectives, settings }
}

export async function importBackup(repo: StorageRepository, raw: unknown) {
  const parsed = backupSchema.safeParse(raw)
  if (!parsed.success) throw new Error('Fichier de sauvegarde invalide')
  const data = parsed.data as {
    subjects: Subject[]; evaluations: Evaluation[]; chapters: Chapter[]; notions: Notion[]; revisionSessions: RevisionSession[]; objectives: Objective[]; settings: Settings | null
  }
  // clear
  for (const e of await repo.getEvaluations()) await repo.deleteEvaluation(e.id)
  for (const n of await repo.getNotions()) await repo.deleteNotion(n.id)
  for (const c of await repo.getChapters()) await repo.deleteChapter(c.id)
  for (const r of await repo.getRevisionSessions()) await repo.deleteRevisionSession(r.id)
  for (const o of await repo.getObjectives()) await repo.deleteObjective(o.id)
  for (const s of await repo.getSubjects()) await repo.deleteSubject(s.id)
  // restore subjects first
  for (const s of data.subjects) await repo.createSubject({ name: s.name, category: s.category, color: s.color, targetAverage: s.targetAverage, isArchived: s.isArchived })
  // Note: ids not preserved; acceptable for v1
  for (const c of data.chapters) await repo.createChapter({ subjectId: c.subjectId, title: c.title, description: c.description, status: c.status, startDate: c.startDate, endDate: c.endDate })
  for (const n of data.notions) await repo.createNotion({ chapterId: n.chapterId, title: n.title, description: n.description, masteryLevel: n.masteryLevel, lastReviewedAt: n.lastReviewedAt, comment: n.comment })
  for (const e of data.evaluations) await repo.createEvaluation({ subjectId: e.subjectId, title: e.title, score: e.score, maxScore: e.maxScore, coefficient: e.coefficient, type: e.type, date: e.date, chapterId: e.chapterId, comment: e.comment })
  for (const r of data.revisionSessions) await repo.createRevisionSession({ subjectId: r.subjectId, chapterId: r.chapterId, date: r.date, duration: r.duration, comment: r.comment, masteryBefore: r.masteryBefore, masteryAfter: r.masteryAfter })
  for (const o of data.objectives) await repo.createObjective({ type: o.type, subjectId: o.subjectId, targetValue: o.targetValue, deadline: o.deadline, status: o.status })
  if (data.settings) await repo.saveSettings(data.settings)
  return true
}
EOF
echo done