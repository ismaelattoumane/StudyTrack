import type { Evaluation } from '../types'
import type { MockExam } from '../types/study'
import { roundTo, subjectAverage } from './calculations'

export const PRESETS_MIN = [30, 55, 120, 240] as const

export interface RunningMock {
  subjectId: string
  title: string
  durationMin: number
  /** Horodatage (ms) du départ. */
  startedAt: number
}

/** Secondes restantes (peut être négatif : temps dépassé). */
export function remainingSeconds(run: RunningMock, nowMs: number): number {
  return Math.round((run.startedAt + run.durationMin * 60_000 - nowMs) / 1000)
}

/** 1:05:09 ou 05:09 ; le signe − indique un dépassement. */
export function formatClock(totalSeconds: number): string {
  const sign = totalSeconds < 0 ? '−' : ''
  const s = Math.abs(totalSeconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${sign}${h > 0 ? `${h}:${pad(m)}` : pad(m)}:${pad(sec)}`
}

/** Valide la note d'un examen blanc ; renvoie un message d'erreur ou null. */
export function validateMockScore(score: number | null, max: number | null): string | null {
  if (max === null || !(max > 0)) return 'Le barème doit être positif'
  if (score === null) return 'Saisis ta note'
  if (!(score >= 0)) return 'La note ne peut pas être négative'
  if (score > max) return 'La note dépasse le barème'
  return null
}

export const mockOn20 = (m: MockExam): number | null => (m.score === null ? null : roundTo((m.score / m.max) * 20, 100))

export interface MockSummary {
  count: number
  /** Moyenne des examens blancs notés, sur 20. */
  mockAverage: number | null
  /** Moyenne réelle de la matière (évaluations notées), sur 20. */
  realAverage: number | null
  /** mockAverage - realAverage : positif = tu t'en sors mieux en blanc qu'en vrai. */
  gap: number | null
  best: number | null
}

export function mockSummary(mocks: MockExam[], evaluations: Evaluation[], subjectId: string): MockSummary {
  const marks = mocks.filter((m) => m.subjectId === subjectId).map(mockOn20).filter((n): n is number => n !== null)
  const mockAverage = marks.length === 0 ? null : roundTo(marks.reduce((a, b) => a + b, 0) / marks.length, 100)
  const realAverage = subjectAverage(evaluations.filter((e) => e.subjectId === subjectId))
  return {
    count: marks.length,
    mockAverage,
    realAverage,
    gap: mockAverage !== null && realAverage !== null ? roundTo(mockAverage - realAverage, 100) : null,
    best: marks.length === 0 ? null : Math.max(...marks),
  }
}
