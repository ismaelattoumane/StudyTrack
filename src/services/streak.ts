import { addDays } from './planner'

export interface StreakResult {
  /** Jours d'affilée avec au moins une révision (aujourd'hui compte s'il est fait). */
  current: number
  best: number
  doneToday: boolean
}

/**
 * Série de jours de révision. `dates` : dates (AAAA-MM-JJ ou ISO) des séances réalisées.
 * Si aujourd'hui n'est pas encore fait, la série d'hier reste vivante : elle ne casse qu'après un jour entier sans révision.
 */
export function computeStreak(dates: string[], today: string): StreakResult {
  const days = new Set(dates.map((d) => d.slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today))
  const doneToday = days.has(today)

  let current = 0
  let cursor = doneToday ? today : addDays(today, -1)
  while (days.has(cursor)) {
    current++
    cursor = addDays(cursor, -1)
  }

  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of [...days].sort()) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1
    if (run > best) best = run
    prev = d
  }
  return { current, best, doneToday }
}

/** Évaluations dans les `withinDays` prochains jours (0 = aujourd'hui), triées par date. */
export function examsSoon<T extends { date: string }>(exams: T[], today: string, withinDays: number): (T & { inDays: number })[] {
  const out: (T & { inDays: number })[] = []
  for (const e of exams) {
    for (let n = 0; n <= withinDays; n++) {
      if (addDays(today, n) === e.date) {
        out.push({ ...e, inDays: n })
        break
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}
