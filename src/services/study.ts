import type { PlannerData } from '../types/planner'
import type { StudyData } from '../types/study'

export const emptyStudy = (): StudyData => ({ mistakes: [], mocks: [], decks: {} })

export function getStudy(planner: PlannerData): StudyData {
  return { ...emptyStudy(), ...(planner.study ?? {}) }
}

/** Renvoie un planning dont les données d'étude ont été modifiées par `fn` (le reste est conservé). */
export function updateStudy(planner: PlannerData, fn: (s: StudyData) => StudyData): PlannerData {
  return { ...planner, study: fn(getStudy(planner)) }
}

/** Supprime les données d'étude liées à une matière ou un chapitre qui n'existent plus. */
export function cleanStudy(study: StudyData, ids: { subjects: Set<string>; chapters: Set<string> }): StudyData {
  return {
    mistakes: study.mistakes
      .filter((m) => ids.subjects.has(m.subjectId))
      .map((m) => (m.chapterId && !ids.chapters.has(m.chapterId) ? { ...m, chapterId: null } : m)),
    mocks: study.mocks.filter((m) => ids.subjects.has(m.subjectId)),
    decks: Object.fromEntries(Object.entries(study.decks).filter(([chapterId]) => ids.chapters.has(chapterId))),
  }
}
