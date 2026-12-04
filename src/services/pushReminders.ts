import type { Chapter, Subject } from '../types'
import type { PlanItem, UpcomingExam } from '../types/planner'
import { addDays } from './planner'

export interface PushReminder {
  id: string
  /** ISO UTC. */
  at: string
  title: string
  body: string
}

export const MAX_REMINDERS = 60
const HORIZON_DAYS = 14
const SESSION_LEAD_MINUTES = 10
/** Heure locale du rappel « demain » et du rappel « aujourd'hui » d'une évaluation. */
const EVE = { h: 18, m: 0 }
const MORNING = { h: 7, m: 30 }

/** Date AAAA-MM-JJ + heure locale -> ISO UTC (selon le fuseau de l'appareil). */
function localToIso(date: string, h: number, m: number): string {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, mo - 1, d, h, m).toISOString()
}

function toMinutes(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

function todayOf(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Rappels à faire envoyer par le serveur : veille et matin d'une évaluation, 10 min avant chaque séance prévue. */
export function buildReminders(input: { subjects: Subject[]; chapters: Chapter[]; exams: UpcomingExam[]; planItems: PlanItem[] }, now: Date): PushReminder[] {
  const subject = new Map(input.subjects.map((s) => [s.id, s.name]))
  const chapter = new Map(input.chapters.map((c) => [c.id, c.title]))
  const today = todayOf(now)
  const limit = addDays(today, HORIZON_DAYS)
  const nowMs = now.getTime()
  const out: PushReminder[] = []

  for (const e of input.exams) {
    if (e.date < today || e.date > limit) continue
    const name = subject.get(e.subjectId) ?? ''
    const eve = localToIso(addDays(e.date, -1), EVE.h, EVE.m)
    const morning = localToIso(e.date, MORNING.h, MORNING.m)
    if (Date.parse(eve) > nowMs) out.push({ id: `exam-eve|${e.id}`, at: eve, title: `📌 ${e.title} demain`, body: name })
    if (Date.parse(morning) > nowMs) out.push({ id: `exam-day|${e.id}`, at: morning, title: `📌 ${e.title} aujourd’hui`, body: name ? `${name} · bon courage !` : 'Bon courage !' })
  }

  for (const i of input.planItems) {
    if (i.status === 'done' || i.date < today || i.date > limit) continue
    const start = toMinutes(i.start)
    const end = toMinutes(i.end)
    if (start === null) continue
    const lead = Math.max(0, start - SESSION_LEAD_MINUTES)
    const at = localToIso(i.date, Math.floor(lead / 60), lead % 60)
    if (Date.parse(at) <= nowMs) continue
    const exam = input.exams.find((e) => e.id === i.examId)
    const what = [exam ? subject.get(exam.subjectId) : null, i.chapterId ? chapter.get(i.chapterId) : null].filter(Boolean).join(' · ')
    out.push({ id: `plan|${i.id}`, at, title: `✏️ Révision à ${i.start}`, body: `${what || 'Séance prévue'}${end !== null ? ` · ${end - start} min` : ''}` })
  }

  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(0, MAX_REMINDERS)
}
