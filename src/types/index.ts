export type SubjectCategory = 'specialite' | 'tronc' | 'option' | 'autre'

export interface Subject {
  id: string
  name: string
  category: SubjectCategory
  color: string
  targetAverage: number | null
  /** Coefficient proposé pour les nouvelles notes de cette matière (import Pronote, formulaire). */
  defaultCoefficient?: number | null
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export type EvaluationType = 'DS' | 'DM' | 'oral' | 'interrogation' | 'projet'

export interface Evaluation {
  id: string
  subjectId: string
  title: string
  score: number | null
  maxScore: number
  coefficient: number
  type: EvaluationType
  date: string
  chapterId: string | null
  comment: string | null
  /** Stats de la classe, dans la même unité que la note (facultatif). */
  classAverage?: number | null
  classMax?: number | null
  classMin?: number | null
  /** Évaluation « bonus » : ne compte dans la moyenne que si elle la fait monter. */
  optional?: boolean
  createdAt: string
  updatedAt: string
}

export type ChapterStatus = 'not_started' | 'in_progress' | 'done' | 'to_review' | 'mastered'

export interface Chapter {
  id: string
  subjectId: string
  title: string
  description: string | null
  status: ChapterStatus
  startDate: string | null
  endDate: string | null
  createdAt: string
  updatedAt: string
}

export type MasteryLevel = 'not_studied' | 'discovered' | 'learning' | 'acquired' | 'mastered'

export interface Notion {
  id: string
  chapterId: string
  title: string
  description: string | null
  masteryLevel: MasteryLevel
  lastReviewedAt: string | null
  comment: string | null
}

export interface RevisionSession {
  id: string
  subjectId: string
  chapterId: string | null
  date: string
  duration: number | null
  comment: string | null
  masteryBefore: MasteryLevel | null
  masteryAfter: MasteryLevel | null
}

export type ObjectiveType = 'general_average' | 'subject_average' | 'chapter_mastery' | 'progression'

export interface Objective {
  id: string
  type: ObjectiveType
  subjectId: string | null
  targetValue: number
  deadline: string | null
  status: 'active' | 'done' | 'cancelled'
}

/** Période scolaire (trimestre, semestre…), bornes incluses, au format AAAA-MM-JJ. */
export interface Period {
  id: string
  name: string
  start: string
  end: string
}

export interface Settings {
  theme: 'dark'
  schoolYear: string
  dashboardPreferences: Record<string, unknown>
  calculationPreferences: {
    generalAverageMode: 'simple' | 'weighted'
    /** Coefficient global de chaque matière (mode pondéré). Absent = poids 1. */
    subjectWeights?: Record<string, number>
    /** Périodes du bulletin. Absent = périodes par défaut selon l'année scolaire. */
    periods?: Period[]
  }
}
