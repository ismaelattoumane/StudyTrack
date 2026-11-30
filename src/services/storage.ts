import type { Subject, Evaluation, Chapter, Notion, RevisionSession, Objective, Settings } from '../types'
import type { PlannerData } from '../types/planner'
import type { SubjectInput, EvaluationInput, ChapterInput, NotionInput, RevisionSessionInput, ObjectiveInput, SettingsInput } from '../types/schemas'

/** Éléments qui seront supprimés avec une matière (cahier 6.3 : la confirmation doit les détailler). */
export interface SubjectDeletionImpact {
  evaluations: number
  chapters: number
  notions: number
  revisionSessions: number
  objectives: number
}

/** Éléments touchés par la suppression d'un chapitre. */
export interface ChapterDeletionImpact {
  notions: number
  /** Évaluations conservées mais détachées du chapitre. */
  evaluations: number
  /** Séances de révision conservées mais détachées du chapitre. */
  revisionSessions: number
}

export interface BackupData {
  subjects: Subject[]
  evaluations: Evaluation[]
  chapters: Chapter[]
  notions: Notion[]
  revisionSessions: RevisionSession[]
  objectives: Objective[]
  settings: Settings | null
  /** Absent dans les sauvegardes de version 1. */
  planner: PlannerData | null
}

export interface StorageRepository {
  // Subjects
  getSubjects(): Promise<Subject[]>
  getSubject(id: string): Promise<Subject | null>
  createSubject(data: SubjectInput): Promise<Subject>
  updateSubject(id: string, data: Partial<SubjectInput>): Promise<Subject>
  /** Lecture seule : ce que supprimerait deleteSubject. */
  getSubjectImpact(id: string): Promise<SubjectDeletionImpact>
  deleteSubject(id: string): Promise<SubjectDeletionImpact>
  // Evaluations
  getEvaluations(): Promise<Evaluation[]>
  getEvaluationsBySubject(subjectId: string): Promise<Evaluation[]>
  createEvaluation(data: EvaluationInput): Promise<Evaluation>
  updateEvaluation(id: string, data: Partial<EvaluationInput>): Promise<Evaluation>
  deleteEvaluation(id: string): Promise<void>
  // Chapters
  getChapters(): Promise<Chapter[]>
  getChaptersBySubject(subjectId: string): Promise<Chapter[]>
  createChapter(data: ChapterInput): Promise<Chapter>
  updateChapter(id: string, data: Partial<ChapterInput>): Promise<Chapter>
  /** Lecture seule : ce que modifierait deleteChapter. */
  getChapterImpact(id: string): Promise<ChapterDeletionImpact>
  deleteChapter(id: string): Promise<ChapterDeletionImpact>
  // Notions
  getNotions(): Promise<Notion[]>
  getNotionsByChapter(chapterId: string): Promise<Notion[]>
  createNotion(data: NotionInput): Promise<Notion>
  updateNotion(id: string, data: Partial<NotionInput>): Promise<Notion>
  deleteNotion(id: string): Promise<void>
  // Revision sessions
  getRevisionSessions(): Promise<RevisionSession[]>
  createRevisionSession(data: RevisionSessionInput): Promise<RevisionSession>
  deleteRevisionSession(id: string): Promise<void>
  // Objectives
  getObjectives(): Promise<Objective[]>
  createObjective(data: ObjectiveInput): Promise<Objective>
  updateObjective(id: string, data: Partial<ObjectiveInput>): Promise<Objective>
  deleteObjective(id: string): Promise<void>
  // Settings
  getSettings(): Promise<Settings | null>
  saveSettings(data: SettingsInput): Promise<Settings>
  // Bac, emploi du temps et planning de révision (un seul document)
  getPlanner(): Promise<PlannerData | null>
  savePlanner(data: PlannerData): Promise<PlannerData>
  /** Remplace toutes les données en une seule transaction : tout ou rien. */
  replaceAll(data: BackupData): Promise<void>
}
