import type { Mistake, MistakeCause } from '../types/study'
import { isDue, nextSchedule } from './leitner'

export const CAUSE_LABELS: Record<MistakeCause, string> = {
  course: '📖 Cours pas su',
  careless: '😅 Étourderie',
  method: '🧭 Mauvaise méthode',
  time: '⏱️ Manque de temps',
  understanding: '🤔 Pas compris',
}

export interface MistakeInput {
  subjectId: string
  chapterId: string | null
  evaluationId: string | null
  what: string
  cause: MistakeCause
  fix: string
}

/** Valide la saisie ; renvoie un message d'erreur ou null. */
export function validateMistake(i: Pick<MistakeInput, 'subjectId' | 'what'>): string | null {
  if (!i.subjectId) return 'Choisis une matière'
  if (i.what.trim().length === 0) return 'Décris ce que tu as raté'
  if (i.what.trim().length > 600) return 'Description trop longue (600 caractères au plus)'
  return null
}

/** Nouvelle erreur : à revoir demain. */
export function createMistake(input: MistakeInput, today: string, id: string): Mistake {
  const s = nextSchedule(undefined, false, today)
  return {
    id,
    subjectId: input.subjectId,
    chapterId: input.chapterId,
    evaluationId: input.evaluationId,
    what: input.what.trim(),
    cause: input.cause,
    fix: input.fix.trim(),
    status: 'open',
    createdAt: today,
    reviewedAt: null,
    box: s.box,
    due: s.due,
  }
}

export const dueMistakes = (list: Mistake[], today: string): Mistake[] => list.filter((m) => m.status === 'open' && isDue(m, today)).sort((a, b) => a.due.localeCompare(b.due))

/** Résultat d'une révision : réussi 5 fois d'affilée (boîte 5 puis réussite) -> « corrigée ». */
export function reviewMistake(m: Mistake, correct: boolean, today: string): Mistake {
  if (correct && m.box >= 5) return { ...m, status: 'fixed', reviewedAt: today }
  const s = nextSchedule(m.box, correct, today)
  return { ...m, box: s.box, due: s.due, reviewedAt: today }
}

export interface CauseStat {
  cause: MistakeCause
  count: number
}

/** Causes les plus fréquentes parmi les erreurs ouvertes (pour savoir où progresser). */
export function causeStats(list: Mistake[]): CauseStat[] {
  const counts = new Map<MistakeCause, number>()
  for (const m of list) counts.set(m.cause, (counts.get(m.cause) ?? 0) + 1)
  return [...counts.entries()].map(([cause, count]) => ({ cause, count })).sort((a, b) => b.count - a.count)
}
