import { z } from 'zod'

export const isoDate = z.string().refine((v) => v !== '' && !isNaN(Date.parse(v)), 'Date invalide')

export const masteryLevelEnum = z.enum(['not_studied', 'discovered', 'learning', 'acquired', 'mastered'], { error: 'Niveau de maîtrise invalide' })
export const chapterStatusEnum = z.enum(['not_started', 'in_progress', 'done', 'to_review', 'mastered'], { error: 'Statut invalide' })
export const objectiveStatusEnum = z.enum(['active', 'done', 'cancelled'], { error: 'Statut invalide' })

export const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire').max(100, 'Le nom est trop long (100 caractères maximum)'),
  category: z.enum(['specialite', 'tronc', 'option', 'autre'], { error: 'Catégorie invalide' }),
  color: z.string().min(1, 'Choisissez une couleur'),
  targetAverage: z
    .number({ error: 'Objectif invalide' })
    .min(0, "L'objectif doit être compris entre 0 et 20")
    .max(20, "L'objectif doit être compris entre 0 et 20")
    .nullable()
    .optional(),
  isArchived: z.boolean().optional(),
})

export const evaluationSchema = z.object({
  subjectId: z.string().min(1, 'Matière obligatoire'),
  title: z.string().trim().min(1, "Le nom de l'évaluation est obligatoire").max(200, 'Le nom est trop long'),
  score: z.number({ error: 'Note invalide' }).min(0, 'La note ne peut pas être négative').nullable().optional(),
  maxScore: z.number({ error: 'Barème invalide' }).positive('Le barème doit être supérieur à 0'),
  coefficient: z.number({ error: 'Coefficient invalide' }).positive('Le coefficient doit être supérieur à 0'),
  type: z.enum(['DS', 'DM', 'oral', 'interrogation', 'projet'], { error: "Type d'évaluation invalide" }),
  date: isoDate,
  chapterId: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
})

export const chapterSchema = z.object({
  subjectId: z.string().min(1, 'Matière obligatoire'),
  title: z.string().trim().min(1, 'Le titre est obligatoire').max(200, 'Le titre est trop long'),
  description: z.string().nullable().optional(),
  status: chapterStatusEnum,
  startDate: isoDate.nullable().optional(),
  endDate: isoDate.nullable().optional(),
})

export const notionSchema = z.object({
  chapterId: z.string().min(1, 'Choisissez un chapitre'),
  title: z.string().trim().min(1, 'Le titre est obligatoire').max(200, 'Le titre est trop long'),
  description: z.string().nullable().optional(),
  masteryLevel: masteryLevelEnum,
  lastReviewedAt: isoDate.nullable().optional(),
  comment: z.string().nullable().optional(),
})

export const revisionSessionSchema = z.object({
  subjectId: z.string().min(1, 'Choisissez une matière'),
  chapterId: z.string().nullable().optional(),
  date: isoDate,
  duration: z.number({ error: 'Durée invalide' }).positive('La durée doit être supérieure à 0').nullable().optional(),
  comment: z.string().nullable().optional(),
  masteryBefore: masteryLevelEnum.nullable().optional(),
  masteryAfter: masteryLevelEnum.nullable().optional(),
})

export const objectiveSchema = z.object({
  type: z.enum(['general_average', 'subject_average', 'chapter_mastery', 'progression'], { error: "Type d'objectif invalide" }),
  subjectId: z.string().nullable().optional(),
  targetValue: z.number({ error: 'Valeur cible invalide' }),
  deadline: isoDate.nullable().optional(),
  status: objectiveStatusEnum.optional(),
})

export const settingsSchema = z.object({
  theme: z.literal('dark'),
  schoolYear: z.string().min(1, "L'année scolaire est obligatoire"),
  dashboardPreferences: z.record(z.string(), z.unknown()),
  calculationPreferences: z.object({
    generalAverageMode: z.enum(['simple', 'weighted']),
    subjectWeights: z.record(z.string(), z.number().positive('Le coefficient doit être supérieur à 0')).optional(),
  }),
})

export type SubjectInput = z.infer<typeof subjectSchema>
export type EvaluationInput = z.infer<typeof evaluationSchema>
export type ChapterInput = z.infer<typeof chapterSchema>
export type NotionInput = z.infer<typeof notionSchema>
export type RevisionSessionInput = z.infer<typeof revisionSessionSchema>
export type ObjectiveInput = z.infer<typeof objectiveSchema>
export type SettingsInput = z.infer<typeof settingsSchema>
