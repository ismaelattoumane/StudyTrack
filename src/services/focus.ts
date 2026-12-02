/** Séance de révision en cours (minuteur). Conservée dans le navigateur pour survivre à un changement de page ou un rechargement. */

export interface FocusSession {
  itemId: string
  subjectId: string
  chapterId: string | null
  label: string
  color: string
  /** Horloge (ms) au démarrage. */
  startedAt: number
  plannedMinutes: number
}

const KEY = 'studytrack.focus'

export function remainingSeconds(s: Pick<FocusSession, 'startedAt' | 'plannedMinutes'>, now: number): number {
  return Math.max(0, Math.round((s.startedAt + s.plannedMinutes * 60_000 - now) / 1000))
}

/** Minutes réellement travaillées : au moins 1, jamais plus que prévu (on a pu oublier d'arrêter). */
export function workedMinutes(s: Pick<FocusSession, 'startedAt' | 'plannedMinutes'>, now: number): number {
  return Math.max(1, Math.min(s.plannedMinutes, Math.round((now - s.startedAt) / 60_000)))
}

export function clock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function parseFocus(raw: unknown): FocusSession | null {
  if (typeof raw !== 'object' || raw === null) return null
  const o = raw as Record<string, unknown>
  if (
    typeof o.itemId !== 'string' ||
    typeof o.subjectId !== 'string' ||
    typeof o.label !== 'string' ||
    typeof o.color !== 'string' ||
    typeof o.startedAt !== 'number' ||
    !Number.isFinite(o.startedAt) ||
    typeof o.plannedMinutes !== 'number' ||
    !(o.plannedMinutes > 0 && o.plannedMinutes <= 600)
  ) {
    return null
  }
  return {
    itemId: o.itemId,
    subjectId: o.subjectId,
    chapterId: typeof o.chapterId === 'string' ? o.chapterId : null,
    label: o.label.slice(0, 120),
    color: o.color,
    startedAt: o.startedAt,
    plannedMinutes: o.plannedMinutes,
  }
}

function read(): FocusSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? parseFocus(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

let current: FocusSession | null = read()
const listeners = new Set<() => void>()

export function getFocus(): FocusSession | null {
  return current
}

export function subscribeFocus(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setFocus(next: FocusSession | null): void {
  current = next
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    // stockage indisponible : le minuteur fonctionne quand même pour cette session
  }
  listeners.forEach((l) => l())
}

export function startFocus(s: FocusSession): void {
  setFocus(s)
}

export function clearFocus(): void {
  setFocus(null)
}
