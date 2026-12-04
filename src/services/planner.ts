import type { Chapter, MasteryLevel, Notion } from '../types'
import { cleanStudy } from './study'
import type { PlanItem, PlannerData, PlannerPrefs, ScheduleSlot, UpcomingExam } from '../types/planner'
import { emptyBacProfile } from './bac'

// ---------- Temps (chaînes pures, sans fuseau) ----------

/** « HH:MM » -> minutes depuis minuit. null si invalide. */
export function parseTime(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function parseDate(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return null
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(t) ? null : t
}

/** Ajoute des jours à une date AAAA-MM-JJ. */
export function addDays(date: string, days: number): string {
  const t = parseDate(date)
  if (t === null) throw new Error(`Date invalide : ${date}`)
  return new Date(t + days * 86_400_000).toISOString().slice(0, 10)
}

/** Nombre de jours entiers de a à b (b - a). null si une date est invalide. */
export function dayDiff(a: string, b: string): number | null {
  const ta = parseDate(a)
  const tb = parseDate(b)
  if (ta === null || tb === null) return null
  return Math.round((tb - ta) / 86_400_000)
}

/** 1 = lundi … 7 = dimanche. */
export function weekdayOf(date: string): number {
  const t = parseDate(date)
  if (t === null) throw new Error(`Date invalide : ${date}`)
  const d = new Date(t).getUTCDay()
  return d === 0 ? 7 : d
}

// ---------- Réglages par défaut ----------

export function defaultPrefs(): PlannerPrefs {
  const weekday = { start: '17:30', end: '21:00' }
  const weekend = { start: '09:00', end: '18:00' }
  return {
    windows: { '1': weekday, '2': weekday, '3': weekday, '4': weekday, '5': weekday, '6': weekend, '7': weekend },
    sessionMinutes: 45,
    breakMinutes: 10,
    maxMinutesPerDay: 180,
  }
}

export function emptyPlanner(): PlannerData {
  return { bac: emptyBacProfile(), schedule: [], prefs: defaultPrefs(), exams: [], planItems: [] }
}

// ---------- Contrôle de l'emploi du temps ----------

/** Message d'erreur si le créneau est invalide, null sinon. */
export function validateSlot(slot: { weekday: number; start: string; end: string }): string | null {
  if (!Number.isInteger(slot.weekday) || slot.weekday < 1 || slot.weekday > 7) return 'Jour invalide'
  const s = parseTime(slot.start)
  const e = parseTime(slot.end)
  if (s === null) return 'Heure de début invalide'
  if (e === null) return 'Heure de fin invalide'
  if (e <= s) return 'La fin doit être après le début'
  return null
}

// ---------- Durée de révision nécessaire ----------

/** Minutes de révision par notion selon le niveau de maîtrise actuel. */
export const MINUTES_BY_MASTERY: Record<MasteryLevel, number> = {
  not_studied: 30,
  discovered: 25,
  learning: 20,
  acquired: 10,
  mastered: 5,
}
const MIN_CHAPTER_MINUTES = 20
const CHAPTER_WITHOUT_NOTION_MINUTES = 45
const ROUND = 5

function roundUp(n: number): number {
  return Math.ceil(n / ROUND) * ROUND
}

export interface RevisionNeed {
  chapterId: string
  minutes: number
  notionIds: string[]
}

/** Temps à prévoir par chapitre pour un examen. */
export function revisionNeeds(exam: UpcomingExam, chapters: Chapter[], notions: Notion[]): RevisionNeed[] {
  const needs: RevisionNeed[] = []
  for (const chapterId of exam.chapterIds) {
    const chapter = chapters.find((c) => c.id === chapterId)
    if (!chapter) continue
    const all = notions.filter((n) => n.chapterId === chapterId)
    const chosen = exam.notionIds.length > 0 ? all.filter((n) => exam.notionIds.includes(n.id)) : all
    const minutes =
      chosen.length === 0
        ? CHAPTER_WITHOUT_NOTION_MINUTES
        : Math.max(MIN_CHAPTER_MINUTES, roundUp(chosen.reduce((a, n) => a + MINUTES_BY_MASTERY[n.masteryLevel], 0)))
    needs.push({ chapterId, minutes, notionIds: chosen.map((n) => n.id) })
  }
  return needs
}

// ---------- Créneaux libres ----------

interface Interval {
  start: number
  end: number
}

function subtract(free: Interval[], busy: Interval): Interval[] {
  const out: Interval[] = []
  for (const f of free) {
    if (busy.end <= f.start || busy.start >= f.end) {
      out.push(f)
      continue
    }
    if (busy.start > f.start) out.push({ start: f.start, end: busy.start })
    if (busy.end < f.end) out.push({ start: busy.end, end: f.end })
  }
  return out
}

/** Intervalles libres d'un jour : fenêtre de travail moins cours, autres révisions et durée déjà planifiée. */
export function freeIntervals(
  date: string,
  prefs: PlannerPrefs,
  schedule: ScheduleSlot[],
  occupied: Pick<PlanItem, 'date' | 'start' | 'end'>[]
): Interval[] {
  const w = prefs.windows[String(weekdayOf(date))]
  if (!w) return []
  const ws = parseTime(w.start)
  const we = parseTime(w.end)
  if (ws === null || we === null || we <= ws) return []
  let free: Interval[] = [{ start: ws, end: we }]
  const weekday = weekdayOf(date)
  for (const slot of schedule) {
    if (slot.weekday !== weekday) continue
    const s = parseTime(slot.start)
    const e = parseTime(slot.end)
    if (s === null || e === null || e <= s) continue
    free = subtract(free, { start: s, end: e })
  }
  for (const o of occupied) {
    if (o.date !== date) continue
    const s = parseTime(o.start)
    const e = parseTime(o.end)
    if (s === null || e === null || e <= s) continue
    // la pause est conservée autour des séances déjà posées
    free = subtract(free, { start: Math.max(0, s - prefs.breakMinutes), end: e + prefs.breakMinutes })
  }
  return free
}

function plannedMinutes(date: string, items: Pick<PlanItem, 'date' | 'start' | 'end'>[]): number {
  let total = 0
  for (const i of items) {
    if (i.date !== date) continue
    const s = parseTime(i.start)
    const e = parseTime(i.end)
    if (s !== null && e !== null && e > s) total += e - s
  }
  return total
}

// ---------- Proposition de planning ----------

export interface ProposeInput {
  exam: UpcomingExam
  chapters: Chapter[]
  notions: Notion[]
  schedule: ScheduleSlot[]
  prefs: PlannerPrefs
  /** Séances déjà posées (autres examens, ou séances acceptées à conserver). */
  occupied: PlanItem[]
  /**
   * Séances de CET examen déjà acceptées ou faites : elles réduisent le temps à planifier
   * (elles doivent aussi figurer dans `occupied` pour bloquer leur créneau).
   */
  keep?: PlanItem[]
  /** AAAA-MM-JJ : premier jour possible. */
  today: string
  /** Minutes depuis minuit : si today est le premier jour, rien avant cette heure. */
  nowMinutes?: number
  newId: () => string
}

export interface PlanProposal {
  items: PlanItem[]
  /** Minutes de révision demandées mais impossibles à placer. */
  unplacedMinutes: number
  /** Séances impossibles à placer (chapitre + minutes). */
  unplaced: { chapterId: string | null; minutes: number }[]
  /** Messages lisibles : manque de place, examen passé, etc. */
  warnings: string[]
}

interface SessionDraft {
  chapterId: string | null
  notionIds: string[]
  minutes: number
  recap: boolean
}

const MIN_SESSION = 15
const RECAP_MINUTES = 30

function splitNeeds(needs: RevisionNeed[], sessionMinutes: number): SessionDraft[] {
  const size = Math.max(MIN_SESSION, sessionMinutes)
  const drafts: SessionDraft[] = []
  for (const n of needs) {
    let left = n.minutes
    while (left > 0) {
      let m = Math.min(size, left)
      // évite une dernière séance minuscule : on la fusionne si elle fait moins du minimum
      if (left - m > 0 && left - m < MIN_SESSION) m = left
      drafts.push({ chapterId: n.chapterId, notionIds: n.notionIds, minutes: m, recap: false })
      left -= m
    }
  }
  return drafts
}

/**
 * Propose des séances de révision avant un examen, réparties sur les jours disponibles,
 * en dehors des cours de l'emploi du temps et des autres séances.
 * Fonction pure et déterministe (l'identifiant des séances vient de `newId`).
 */
export function proposePlan(input: ProposeInput): PlanProposal {
  const { exam, chapters, notions, schedule, prefs, occupied, today, nowMinutes, newId, keep = [] } = input
  const warnings: string[] = []

  const daysLeft = dayDiff(today, exam.date)
  if (daysLeft === null) return { items: [], unplacedMinutes: 0, unplaced: [], warnings: ['Date de l’évaluation invalide'] }
  if (daysLeft <= 0) return { items: [], unplacedMinutes: 0, unplaced: [], warnings: ['L’évaluation est aujourd’hui ou déjà passée : rien à planifier'] }

  const covered = new Map<string, number>()
  for (const k of keep) {
    const s = parseTime(k.start)
    const e = parseTime(k.end)
    if (k.chapterId && s !== null && e !== null && e > s) covered.set(k.chapterId, (covered.get(k.chapterId) ?? 0) + (e - s))
  }
  const allNeeds = revisionNeeds(exam, chapters, notions)
  const needs = allNeeds
    .map((n) => ({ ...n, minutes: n.minutes - (covered.get(n.chapterId) ?? 0) }))
    .filter((n) => n.minutes >= MIN_SESSION)
  if (allNeeds.length > 0 && needs.length === 0) {
    return { items: [], unplacedMinutes: 0, unplaced: [], warnings: ['Les séances déjà acceptées couvrent déjà le temps prévu'] }
  }
  if (needs.length === 0) {
    return { items: [], unplacedMinutes: 0, unplaced: [], warnings: ['Aucun chapitre sélectionné : ajoutez au moins un chapitre à réviser'] }
  }

  const drafts = splitNeeds(needs, prefs.sessionMinutes)
  const recapDay = addDays(exam.date, -1)

  // Jours disponibles : d'aujourd'hui à la veille de l'examen.
  const days: string[] = []
  for (let i = 0; i < daysLeft; i++) days.push(addDays(today, i))

  const placed: PlanItem[] = []
  const unplaced: { chapterId: string | null; minutes: number }[] = []
  const allOccupied = () => [...occupied, ...placed]

  /** Cherche une place pour `minutes` le jour donné ; renvoie [start,end] ou null. */
  function findSlot(date: string, minutes: number): [number, number] | null {
    if (plannedMinutes(date, allOccupied()) + minutes > prefs.maxMinutesPerDay) return null
    for (const f of freeIntervals(date, prefs, schedule, allOccupied())) {
      let start = f.start
      if (date === today && nowMinutes !== undefined) start = Math.max(start, Math.ceil((nowMinutes + 15) / 5) * 5)
      if (f.end - start >= minutes) return [start, start + minutes]
    }
    return null
  }

  function place(draft: SessionDraft, date: string): boolean {
    const slot = findSlot(date, draft.minutes)
    if (!slot) return false
    placed.push({
      id: newId(),
      examId: exam.id,
      chapterId: draft.chapterId,
      notionIds: draft.notionIds,
      date,
      start: formatTime(slot[0]),
      end: formatTime(slot[1]),
      status: 'proposed',
      recap: draft.recap,
    })
    return true
  }

  // Séance de synthèse la veille (30 min max), seulement s'il y a assez de chapitres/temps pour que ce soit utile.
  const totalMinutes = needs.reduce((a, n) => a + n.minutes, 0)
  const hasRecap = keep.some((k) => k.recap)
  const wantRecap = !hasRecap && totalMinutes + [...covered.values()].reduce((a, b) => a + b, 0) >= 60 && days.includes(recapDay)
  const recap: SessionDraft | null = wantRecap
    ? { chapterId: null, notionIds: [], minutes: RECAP_MINUTES, recap: true }
    : null

  // Les séances principales sont réparties régulièrement sur les jours disponibles (hors veille si une synthèse est prévue).
  const mainDays = recap && days.length > 1 ? days.filter((d) => d !== recapDay) : days
  const n = drafts.length
  for (let i = 0; i < n; i++) {
    const draft = drafts[i]!
    const target = Math.min(mainDays.length - 1, Math.floor((i * mainDays.length) / n))
    let ok = false
    // d'abord à partir du jour visé, puis les jours suivants, puis les jours précédents
    for (let k = target; k < mainDays.length && !ok; k++) ok = place(draft, mainDays[k]!)
    for (let k = target - 1; k >= 0 && !ok; k--) ok = place(draft, mainDays[k]!)
    // en dernier recours : la veille elle-même, si on avait mis la synthèse à part
    if (!ok && mainDays.length !== days.length) ok = place(draft, recapDay)
    if (!ok) unplaced.push({ chapterId: draft.chapterId, minutes: draft.minutes })
  }

  if (recap && !place(recap, recapDay)) {
    warnings.push('Pas de place la veille pour une séance de synthèse.')
  }

  const unplacedMinutes = unplaced.reduce((a, u) => a + u.minutes, 0)
  if (unplacedMinutes > 0) {
    warnings.push(
      `Il manque ${unplacedMinutes} min : pas assez de temps libre avant l’évaluation. Élargissez vos plages de travail ou retirez des chapitres.`
    )
  }
  if (daysLeft < 3) warnings.push('L’évaluation est très proche : le planning est condensé.')

  placed.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  return { items: placed, unplacedMinutes, unplaced, warnings }
}

// ---------- Modification manuelle d'une séance ----------

/** Message d'erreur si la séance modifiée est invalide ou chevauche un cours / une autre séance, null sinon. */
export function checkItemPlacement(
  item: Pick<PlanItem, 'id' | 'date' | 'start' | 'end'>,
  schedule: ScheduleSlot[],
  others: PlanItem[],
  examDate: string | null
): string | null {
  const s = parseTime(item.start)
  const e = parseTime(item.end)
  if (parseDate(item.date) === null) return 'Date invalide'
  if (s === null || e === null) return 'Heure invalide'
  if (e <= s) return 'La fin doit être après le début'
  if (examDate && item.date >= examDate) return 'La séance doit avoir lieu avant l’évaluation'
  const weekday = weekdayOf(item.date)
  for (const slot of schedule) {
    if (slot.weekday !== weekday) continue
    const ss = parseTime(slot.start)
    const se = parseTime(slot.end)
    if (ss !== null && se !== null && s < se && e > ss) return `Chevauche « ${slot.label} » (${slot.start}–${slot.end})`
  }
  for (const o of others) {
    if (o.id === item.id || o.date !== item.date) continue
    const os = parseTime(o.start)
    const oe = parseTime(o.end)
    if (os !== null && oe !== null && s < oe && e > os) return `Chevauche une autre séance de révision (${o.start}–${o.end})`
  }
  return null
}

// ---------- Nettoyage des références ----------

/** Retire des données de planning ce qui pointe vers une matière, un chapitre ou une notion supprimés. */
export function cleanPlanner(
  planner: PlannerData,
  ids: { subjects: Set<string>; chapters: Set<string>; notions: Set<string> }
): PlannerData {
  const exams = planner.exams
    .filter((e) => ids.subjects.has(e.subjectId))
    .map((e) => ({
      ...e,
      chapterIds: e.chapterIds.filter((c) => ids.chapters.has(c)),
      notionIds: e.notionIds.filter((n) => ids.notions.has(n)),
    }))
  const examIds = new Set(exams.map((e) => e.id))
  const planItems = planner.planItems
    .filter((i) => examIds.has(i.examId))
    .map((i) => ({
      ...i,
      chapterId: i.chapterId && ids.chapters.has(i.chapterId) ? i.chapterId : null,
      notionIds: i.notionIds.filter((n) => ids.notions.has(n)),
    }))
  const subjectMapping = Object.fromEntries(Object.entries(planner.bac.subjectMapping).filter(([id]) => ids.subjects.has(id)))
  const study = planner.study ? cleanStudy(planner.study, { subjects: ids.subjects, chapters: ids.chapters }) : undefined
  return { ...planner, exams, planItems, bac: { ...planner.bac, subjectMapping }, ...(study ? { study } : {}) }
}
