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
  defaultCoefficient: z.number({ error: 'Coefficient invalide' }).gt(0, 'Le coefficient doit être supérieur à 0').max(100, 'Le coefficient est trop grand').nullable().optional(),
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
  classAverage: z.number({ error: 'Valeur invalide' }).min(0, 'Valeur négative impossible').nullable().optional(),
  classMax: z.number({ error: 'Valeur invalide' }).min(0, 'Valeur négative impossible').nullable().optional(),
  classMin: z.number({ error: 'Valeur invalide' }).min(0, 'Valeur négative impossible').nullable().optional(),
  optional: z.boolean().optional(),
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

export const periodSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1, 'Le nom de la période est obligatoire').max(50, 'Le nom est trop long'),
    start: isoDate,
    end: isoDate,
  })
  .refine((p) => p.end >= p.start, { message: 'La fin doit être après le début', path: ['end'] })

export const settingsSchema = z.object({
  theme: z.literal('dark'),
  schoolYear: z.string().min(1, "L'année scolaire est obligatoire"),
  dashboardPreferences: z.record(z.string(), z.unknown()),
  calculationPreferences: z.object({
    generalAverageMode: z.enum(['simple', 'weighted']),
    subjectWeights: z.record(z.string(), z.number().positive('Le coefficient doit être supérieur à 0')).optional(),
    periods: z.array(periodSchema).optional(),
  }),
})

export type SubjectInput = z.infer<typeof subjectSchema>
export type EvaluationInput = z.infer<typeof evaluationSchema>
export type ChapterInput = z.infer<typeof chapterSchema>
export type NotionInput = z.infer<typeof notionSchema>
export type RevisionSessionInput = z.infer<typeof revisionSessionSchema>
export type ObjectiveInput = z.infer<typeof objectiveSchema>
export type SettingsInput = z.infer<typeof settingsSchema>

// ---------- Bac et planning ----------

const grade = z.number().min(0, 'La note doit être comprise entre 0 et 20').max(20, 'La note doit être comprise entre 0 et 20').nullable()
const timeString = z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/, 'Heure invalide (HH:MM)')
const gradeRecord = z.record(z.string(), grade)

export const ccComponentEnum = z.enum(['histoireGeo', 'scientific', 'lva', 'lvb', 'eps', 'emc'], { error: 'Matière de contrôle continu invalide' })

export const bacProfileSchema = z.object({
  examGrades: gradeRecord,
  premiereAverages: gradeRecord,
  terminaleOverrides: gradeRecord,
  subjectMapping: z.record(z.string(), ccComponentEnum),
  coefficientOverrides: z.record(z.string(), z.number().positive('Le coefficient doit être supérieur à 0')),
})

export const scheduleSlotSchema = z
  .object({
    id: z.string().min(1),
    weekday: z.number().int().min(1).max(7),
    start: timeString,
    end: timeString,
    label: z.string().trim().min(1, 'Le nom du cours est obligatoire').max(100, 'Le nom est trop long'),
  })
  .refine((s) => toMinutes(s.end) > toMinutes(s.start), { message: 'La fin doit être après le début', path: ['end'] })

function toMinutes(t: string): number {
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m)
}

const studyWindow = z
  .object({ start: timeString, end: timeString })
  .refine((w) => toMinutes(w.end) > toMinutes(w.start), { message: 'La fin doit être après le début', path: ['end'] })

export const plannerPrefsSchema = z.object({
  windows: z.record(z.string(), studyWindow.nullable()),
  sessionMinutes: z.number().int().min(15, 'Au moins 15 minutes').max(180, 'Au plus 180 minutes'),
  breakMinutes: z.number().int().min(0).max(60),
  maxMinutesPerDay: z.number().int().min(15, 'Au moins 15 minutes').max(720),
  autoPlan: z.boolean().optional(),
})

export const upcomingExamSchema = z.object({
  id: z.string().min(1),
  subjectId: z.string().min(1, 'Choisissez une matière'),
  title: z.string().trim().min(1, "Le nom de l'évaluation est obligatoire").max(200, 'Le nom est trop long'),
  date: isoDate,
  chapterIds: z.array(z.string()),
  notionIds: z.array(z.string()),
})

export const planItemSchema = z.object({
  id: z.string().min(1),
  examId: z.string().min(1),
  chapterId: z.string().nullable(),
  notionIds: z.array(z.string()),
  date: isoDate,
  start: timeString,
  end: timeString,
  status: z.enum(['proposed', 'accepted', 'done']),
  recap: z.boolean(),
})

const dayString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const storedCardSchema = z.object({ q: z.string().min(1).max(600), a: z.string().min(1).max(600), box: z.number().int().min(1).max(5).optional(), due: dayString.optional() })
export const studyDataSchema = z.object({
  mistakes: z.array(
    z.object({
      id: z.string().min(1),
      subjectId: z.string().min(1),
      chapterId: z.string().nullable(),
      evaluationId: z.string().nullable(),
      what: z.string().min(1).max(600),
      cause: z.enum(['course', 'careless', 'method', 'time', 'understanding']),
      fix: z.string().max(1200),
      status: z.enum(['open', 'fixed']),
      createdAt: dayString,
      reviewedAt: dayString.nullable(),
      box: z.number().int().min(1).max(5),
      due: dayString,
    })
  ),
  mocks: z.array(
    z.object({
      id: z.string().min(1),
      subjectId: z.string().min(1),
      title: z.string().min(1).max(200),
      date: dayString,
      durationMin: z.number().int().min(1).max(600),
      score: z.number().min(0).nullable(),
      max: z.number().positive(),
      note: z.string().max(1200).nullable(),
    })
  ),
  decks: z.record(z.string(), z.object({ cards: z.array(storedCardSchema).max(60), updatedAt: z.string() })),
})

export const plannerDataSchema = z.object({
  bac: bacProfileSchema,
  schedule: z.array(scheduleSlotSchema),
  prefs: plannerPrefsSchema,
  exams: z.array(upcomingExamSchema),
  planItems: z.array(planItemSchema),
  study: studyDataSchema.optional(),
})
