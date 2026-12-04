import type { Chapter, Evaluation, Subject } from '../types'
import type { PlanItem, UpcomingExam } from '../types/planner'
import { computeAlerts } from './alerts'
import { prioritySubjects, subjectAverage } from './calculations'

export interface Priority {
  kind: 'exam' | 'session' | 'drop' | 'review' | 'cards' | 'target' | 'free'
  emoji: string
  /** Phrase courte, lisible en un coup d'œil. */
  title: string
  detail: string | null
  /** Page où agir. */
  to: string
}

interface Input {
  subjects: Subject[]
  evaluations: Evaluation[]
  chapters: Chapter[]
  exams: UpcomingExam[]
  planItems: PlanItem[]
  /** Fiches à revoir aujourd'hui (révision espacée). */
  dueCards?: number
}

/** L'unique chose à faire en premier : évaluation imminente, séance du jour, note en baisse, chapitre à revoir, objectif. */
export function pickPriority(input: Input, today: string, nowMinutes: number): Priority {
  const active = input.subjects.filter((s) => !s.isArchived)
  const name = (id: string) => input.subjects.find((s) => s.id === id)?.name ?? ''
  const alerts = computeAlerts(active, input.evaluations, input.exams, today)

  const exam = alerts.find((a) => a.kind === 'exam' && a.level === 'bad')
  if (exam) return { kind: 'exam', emoji: '📌', title: exam.message, detail: 'Révise maintenant, c’est bientôt !', to: '/planning' }

  const next = input.planItems
    .filter((i) => i.status !== 'done' && i.date === today && (i.end ?? '') > fmt(nowMinutes))
    .sort((a, b) => a.start.localeCompare(b.start))[0]
  if (next) {
    const e = input.exams.find((x) => x.id === next.examId)
    const ch = next.chapterId ? input.chapters.find((c) => c.id === next.chapterId)?.title : null
    return { kind: 'session', emoji: '✏️', title: `${e ? name(e.subjectId) : 'Révision'} à ${next.start}`, detail: ch ?? null, to: '/planning' }
  }

  const drop = alerts.find((a) => a.kind === 'drop')
  if (drop) return { kind: 'drop', emoji: '📉', title: drop.message, detail: 'Regarde ce qui a coincé', to: `/subjects/${drop.subjectId}` }

  const nCards = input.dueCards ?? 0
  if (nCards > 0) return { kind: 'cards', emoji: '🃏', title: `${nCards} fiche${nCards > 1 ? 's' : ''} à revoir`, detail: 'Quelques minutes suffisent', to: '/cards' }

  const review = input.chapters.find((c) => c.status === 'to_review' && active.some((s) => s.id === c.subjectId))
  if (review) return { kind: 'review', emoji: '🔁', title: `Revoir « ${review.title} »`, detail: name(review.subjectId), to: `/subjects/${review.subjectId}` }

  const items = active.map((s) => ({ subjectId: s.id, name: s.name, average: subjectAverage(input.evaluations.filter((e) => e.subjectId === s.id)), targetAverage: s.targetAverage }))
  const far = prioritySubjects(items)[0]
  if (far) return { kind: 'target', emoji: '🎯', title: `${far.name} : encore ${far.gap.toFixed(1).replace('.', ',')} pt pour ton objectif`, detail: null, to: `/subjects/${far.subjectId}` }

  return { kind: 'free', emoji: '🎉', title: 'Rien d’urgent aujourd’hui', detail: 'Profite, ou avance sur un chapitre', to: '/subjects' }
}

function fmt(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}
