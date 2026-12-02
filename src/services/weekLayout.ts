import type { PlanItemStatus, PlannerData } from '../types/planner'
import { addDays, parseTime, weekdayOf } from './planner'
import { normalizeText } from './pronoteImport'

export interface WeekBlock {
  key: string
  kind: 'class' | 'plan'
  startMin: number
  endMin: number
  start: string
  end: string
  label: string
  /** Couleur de la matière si elle est connue. */
  color: string | null
  status?: PlanItemStatus
  recap?: boolean
  itemId?: string
}

export interface WeekExamChip {
  key: string
  title: string
  color: string | null
}

export interface WeekDay {
  date: string
  weekday: number
  isToday: boolean
  exams: WeekExamChip[]
  blocks: WeekBlock[]
  hasContent: boolean
}

export interface WeekLayout {
  days: WeekDay[]
  /** Plage affichée, en minutes depuis minuit (heures pleines). */
  startMin: number
  endMin: number
}

interface SubjectLite {
  id: string
  name: string
  color: string
}

const DEFAULT_START = 8 * 60
const DEFAULT_END = 18 * 60
const MIN_START = 6 * 60
const MAX_END = 23 * 60

/** Lundi de la semaine contenant `date`. */
export function weekStartOf(date: string): string {
  return addDays(date, -(weekdayOf(date) - 1))
}

/** Matière dont le nom apparaît dans le libellé d'un cours (sans accents ni majuscules), sinon null. */
export function matchSubject(label: string, subjects: SubjectLite[]): SubjectLite | null {
  const l = normalizeText(label)
  if (l === '') return null
  let best: SubjectLite | null = null
  for (const s of subjects) {
    const n = normalizeText(s.name)
    if (n.length < 3) continue
    if (l.includes(n) || n.includes(l)) {
      if (best === null || n.length > normalizeText(best.name).length) best = s
    }
  }
  return best
}

export function buildWeek(args: {
  weekStart: string
  today: string
  planner: PlannerData
  subjects: SubjectLite[]
  chapters: { id: string; title: string }[]
}): WeekLayout {
  const { weekStart, today, planner, subjects, chapters } = args
  const subjectById = new Map(subjects.map((s) => [s.id, s]))
  const examById = new Map(planner.exams.map((e) => [e.id, e]))
  const chapterTitle = new Map(chapters.map((c) => [c.id, c.title]))

  let lo = DEFAULT_START
  let hi = DEFAULT_END
  const days: WeekDay[] = []

  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i)
    const weekday = weekdayOf(date)
    const blocks: WeekBlock[] = []

    for (const s of planner.schedule) {
      if (s.weekday !== weekday) continue
      const a = parseTime(s.start)
      const b = parseTime(s.end)
      if (a === null || b === null || b <= a) continue
      blocks.push({ key: `c-${s.id}`, kind: 'class', startMin: a, endMin: b, start: s.start, end: s.end, label: s.label, color: matchSubject(s.label, subjects)?.color ?? null })
    }
    for (const it of planner.planItems) {
      if (it.date !== date) continue
      const a = parseTime(it.start)
      const b = parseTime(it.end)
      if (a === null || b === null || b <= a) continue
      const exam = examById.get(it.examId)
      const subject = exam ? subjectById.get(exam.subjectId) : undefined
      const what = it.recap ? 'Synthèse' : (it.chapterId ? chapterTitle.get(it.chapterId) : null) ?? 'Révision'
      blocks.push({
        key: `r-${it.id}`,
        kind: 'plan',
        startMin: a,
        endMin: b,
        start: it.start,
        end: it.end,
        label: `${subject ? `${subject.name} · ` : ''}${what}`,
        color: subject?.color ?? null,
        status: it.status,
        recap: it.recap,
        itemId: it.id,
      })
    }
    blocks.sort((x, y) => x.startMin - y.startMin || x.endMin - y.endMin)
    for (const b of blocks) {
      lo = Math.min(lo, Math.floor(b.startMin / 60) * 60)
      hi = Math.max(hi, Math.ceil(b.endMin / 60) * 60)
    }

    const exams: WeekExamChip[] = planner.exams
      .filter((e) => e.date === date)
      .map((e) => ({ key: `e-${e.id}`, title: e.title, color: subjectById.get(e.subjectId)?.color ?? null }))

    days.push({ date, weekday, isToday: date === today, exams, blocks, hasContent: blocks.length > 0 || exams.length > 0 })
  }

  return { days, startMin: Math.max(MIN_START, lo), endMin: Math.min(MAX_END, hi) }
}
