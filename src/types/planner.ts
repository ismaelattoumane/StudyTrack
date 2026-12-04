import type { MasteryLevel } from './index'
import type { StudyData } from './study'

// ---------- Bac ----------

/** Matières de contrôle continu auxquelles on peut rattacher une matière StudyTrack. */
export type CcComponent = 'histoireGeo' | 'scientific' | 'lva' | 'lvb' | 'eps' | 'emc'

export interface BacProfile {
  /** Notes /20 des épreuves déjà passées ou saisies (null = pas de note). Clé = id de ligne (voir BAC_LINES). */
  examGrades: Record<string, number | null>
  /** Moyennes annuelles /20 de première, saisies à la main. Clé = id de ligne. */
  premiereAverages: Record<string, number | null>
  /** Moyennes de terminale saisies à la main (priment sur le calcul automatique). Clé = id de ligne. */
  terminaleOverrides: Record<string, number | null>
  /** Matière StudyTrack (id) -> matière de contrôle continu. Sert au calcul automatique de terminale. */
  subjectMapping: Record<string, CcComponent>
  /** Coefficients modifiés par l'utilisateur (si les textes officiels changent). Clé = id de ligne. */
  coefficientOverrides: Record<string, number>
}

// ---------- Emploi du temps et révisions ----------

export interface ScheduleSlot {
  id: string
  /** 1 = lundi … 7 = dimanche. */
  weekday: number
  /** « HH:MM ». */
  start: string
  end: string
  label: string
}

export interface StudyWindow {
  start: string
  end: string
}

export interface PlannerPrefs {
  /** Plage de travail possible, par jour (clé "1".."7") ; absent = jour sans révision. */
  windows: Record<string, StudyWindow | null>
  sessionMinutes: number
  breakMinutes: number
  maxMinutesPerDay: number
  /** Planification automatique des révisions (actif tant que ce n'est pas false). */
  autoPlan?: boolean
}

export interface UpcomingExam {
  id: string
  subjectId: string
  title: string
  /** AAAA-MM-JJ. */
  date: string
  chapterIds: string[]
  /** Si vide : toutes les notions des chapitres sélectionnés. */
  notionIds: string[]
}

export type PlanItemStatus = 'proposed' | 'accepted' | 'done'

export interface PlanItem {
  id: string
  examId: string
  chapterId: string | null
  notionIds: string[]
  /** AAAA-MM-JJ. */
  date: string
  start: string
  end: string
  status: PlanItemStatus
  /** Vrai pour la séance de synthèse de la veille. */
  recap: boolean
}

export interface PlannerData {
  bac: BacProfile
  schedule: ScheduleSlot[]
  prefs: PlannerPrefs
  exams: UpcomingExam[]
  planItems: PlanItem[]
  /** Erreurs, examens blancs, fiches (absent dans les anciennes sauvegardes). */
  study?: StudyData
}

export type { MasteryLevel }
