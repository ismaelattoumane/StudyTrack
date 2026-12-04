import { addDays } from './planner'

/** Jours avant la prochaine révision, selon la boîte (1 à 5) : l'espacement grandit à chaque réussite. */
export const BOX_DAYS = [1, 3, 7, 14, 30] as const
export const MAX_BOX = BOX_DAYS.length

export interface Schedule {
  box: number
  /** AAAA-MM-JJ. */
  due: string
}

/** Après une réponse : réussite -> boîte suivante ; échec -> retour en boîte 1 (revue demain). */
export function nextSchedule(box: number | undefined, correct: boolean, today: string): Schedule {
  const current = Math.min(MAX_BOX, Math.max(1, Math.round(box ?? 1)))
  const next = correct ? Math.min(MAX_BOX, current + 1) : 1
  return { box: next, due: addDays(today, BOX_DAYS[next - 1] as number) }
}

/** À revoir aujourd'hui : jamais vu (pas de date) ou échéance atteinte. */
export function isDue(item: { due?: string }, today: string): boolean {
  return item.due === undefined || item.due <= today
}
