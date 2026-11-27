import { z } from 'zod'
import type { SubjectCategory, EvaluationType, ChapterStatus, MasteryLevel } from './index'

const isoDate = z.string().refine((v) => !isNaN(Date.parse(v)), 'Date invalide')

export const subjectSchema = z.object({
  name: z.string().min(1).max(100),
  category: z.enum(['specialite', 'tronc', 'option', 'autre']),
  color: z.string().min(1),
  targetAverage: z.number().min(0).max(20).nullable().optional(),
  isArchived: z.boolean().optional(),
})

export const evaluationSchema = z.object({
  subjectId: z.string().min(1),
  title: z.string().min(1).max(200),
  score: z.number().min(0).nullable().optional(),
  maxScore: z.number().positive(),
  coefficient: z.number().positive(),
  type: z.enum(['DS', 'DM', 'oral', 'interrogation', 'projet']),
  date: isoDate,
  chapterId: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
})

export const chapterSchema = z.object({
  subjectId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().nullable().optional(),
  status: z.enum(['not_started', 'in_progress', 'done', 'to_review', 'mastered']),
  startDate: isoDate.nullable().optional(),
  endDate: isoDate.nullable().optional(),
})

export const notionSchema = z.object({
  chapterId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().nullable().optional(),
  masteryLevel: z.enum(['not_studied', 'discovered', 'learning', 'acquired', 'mastered']),
  lastReviewedAt: isoDate.nullable().optional(),
  comment: z.string().nullable().optional(),
})

export const revisionSessionSchema = z.object({
  subjectId: z.string().min(1),
  chapterId: z.string().nullable().optional(),
  date: isoDate,
  duration: z.number().positive().nullable().optional(),
  comment: z.string().nullable().optional(),
  masteryBefore: z.enum(['not_studied', 'discovered', 'learning', 'acquired', 'mastered']).nullable().optional(),
  masteryAfter: z.enum(['not_studied', 'discovered', 'learning', 'acquired', 'mastered']).nullable().optional(),
})

export const objectiveSchema = z.object({
  type: z.enum(['general_average', 'subject_average', 'chapter_mastery', 'progression']),
  subjectId: z.string().nullable().optional(),
  targetValue: z.number(),
  deadline: isoDate.nullable().optional(),
  status: z.enum(['active', 'done', 'cancelled']).optional(),
})

export const settingsSchema = z.object({
  theme: z.literal('dark'),
  schoolYear: z.string().min(1),
  dashboardPreferences: z.record(z.string(), z.unknown()),
  calculationPreferences: z.object({ generalAverageMode: z.enum(['simple', 'weighted']) }),
})

export type SubjectInput = z.infer<typeof subjectSchema>
export type EvaluationInput = z.infer<typeof evaluationSchema>
export type ChapterInput = z.infer<typeof chapterSchema>
export type NotionInput = z.infer<typeof notionSchema>
export type RevisionSessionInput = z.infer<typeof revisionSessionSchema>
export type ObjectiveInput = z.infer<typeof objectiveSchema>
export type SettingsInput = z.infer<typeof settingsSchema>
EOF
echo done