import type {
  Subject, SubjectInput,
  Evaluation, EvaluationInput,
  Chapter, ChapterInput,
  Notion, NotionInput,
  RevisionSession, RevisionSessionInput,
  Objective, ObjectiveInput,
  Settings, SettingsInput,
} from '../types'

export interface SubjectDeletionImpact {
  evaluations: number
  chapters: number
  notions: number
  revisionSessions: number
  objectives: number
}

export interface StorageRepository {
  // Subjects
  getSubjects(): Promise<Subject[]>
  getSubject(id: string): Promise<Subject | null>
  createSubject(data: SubjectInput): Promise<Subject>
  updateSubject(id: string, data: Partial<SubjectInput>): Promise<Subject>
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
  deleteChapter(id: string): Promise<void>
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
}
EOF
echo done