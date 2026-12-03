import type { Evaluation, Subject } from '../types'
import type { UpcomingExam } from '../types/planner'
import { requiredScore, roundTo, subjectAverage, validEvaluations } from './calculations'
import { examsSoon } from './streak'

export type AlertKind = 'drop' | 'exam' | 'target'

export interface AppAlert {
  /** Stable : sert à ne notifier qu'une fois. */
  id: string
  kind: AlertKind
  subjectId: string
  /** 'bad' = à traiter, 'warn' = à surveiller, 'info' = bon à savoir. */
  level: 'bad' | 'warn' | 'info'
  message: string
}

/** Baisse de moyenne à partir de laquelle on prévient (points sur 20). */
export const DROP_THRESHOLD = 0.5
/** Nombre de jours avant une évaluation pour prévenir. */
export const EXAM_DAYS = 3

function fmt(n: number): string {
  return roundTo(n, 2).toLocaleString('fr-FR', { maximumFractionDigits: 2 })
}

/** Dernière évaluation notée (date puis création) : celle qui vient d'arriver. */
function lastGraded(evals: Evaluation[]): Evaluation | null {
  const graded = validEvaluations(evals).filter((e) => !e.optional)
  graded.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  return graded[graded.length - 1] ?? null
}

/** Alerte si la dernière note a fait baisser la moyenne de la matière d'au moins DROP_THRESHOLD. */
export function dropAlert(subject: Subject, evals: Evaluation[]): AppAlert | null {
  const mine = evals.filter((e) => e.subjectId === subject.id)
  const last = lastGraded(mine)
  if (!last) return null
  const before = subjectAverage(mine.filter((e) => e.id !== last.id))
  const after = subjectAverage(mine)
  if (before === null || after === null) return null
  const drop = before - after
  if (drop < DROP_THRESHOLD) return null
  return {
    id: `drop|${last.id}`,
    kind: 'drop',
    subjectId: subject.id,
    level: drop >= 1.5 ? 'bad' : 'warn',
    message: `${subject.name} : la moyenne baisse (${fmt(before)} → ${fmt(after)}) après « ${last.title} »`,
  }
}

/** Ce qu'il faut au prochain devoir pour atteindre l'objectif de la matière. */
export function targetAlert(subject: Subject, evals: Evaluation[]): AppAlert | null {
  if (subject.targetAverage === null) return null
  const mine = evals.filter((e) => e.subjectId === subject.id)
  const coef = subject.defaultCoefficient ?? 1
  const r = requiredScore(mine, subject.targetAverage, coef)
  if (r.status === 'possible' && r.score !== null) {
    return { id: `target|${subject.id}|${r.score}`, kind: 'target', subjectId: subject.id, level: r.score > 16 ? 'warn' : 'info', message: `${subject.name} : il te faut ${fmt(r.score)}/20 au prochain devoir pour atteindre ${fmt(subject.targetAverage)}` }
  }
  if (r.status === 'impossible') {
    return { id: `target|${subject.id}|impossible`, kind: 'target', subjectId: subject.id, level: 'bad', message: `${subject.name} : objectif ${fmt(subject.targetAverage)} hors de portée en un seul devoir, il faudra plusieurs bonnes notes` }
  }
  return null
}

export function computeAlerts(subjects: Subject[], evaluations: Evaluation[], exams: UpcomingExam[], today: string): AppAlert[] {
  const out: AppAlert[] = []
  const active = subjects.filter((s) => !s.isArchived)
  for (const e of examsSoon(exams, today, EXAM_DAYS)) {
    const s = active.find((x) => x.id === e.subjectId)
    const when = e.inDays === 0 ? 'aujourd’hui' : e.inDays === 1 ? 'demain' : `dans ${e.inDays} jours`
    out.push({ id: `exam|${e.id}|${e.inDays <= 1 ? e.inDays : 'soon'}`, kind: 'exam', subjectId: e.subjectId, level: e.inDays <= 1 ? 'bad' : 'warn', message: `${s ? s.name + ' : ' : ''}${e.title} ${when}` })
  }
  for (const s of active) {
    const d = dropAlert(s, evaluations)
    if (d) out.push(d)
  }
  for (const s of active) {
    const t = targetAlert(s, evaluations)
    if (t) out.push(t)
  }
  const order = { bad: 0, warn: 1, info: 2 }
  return out.sort((a, b) => order[a.level] - order[b.level])
}
