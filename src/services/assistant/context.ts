import type { AppData } from '../../app/providers/appDataContext'
import { addDays } from '../planner'
import { computeBac } from '../bac'
import { generalAverage, subjectAverages } from '../calculations'
import { computeStreak } from '../streak'
import { classSummary, formatDiff } from '../classComparison'
import { resolveSettings } from '../../utils/settings'
import { formatNote } from '../../utils/format'

/** Références courtes (S1, C2, E1, P3) vues par l'IA ; l'application seule les relie aux vrais identifiants. */
export interface Refs {
  subjects: Map<string, string>
  chapters: Map<string, string>
  exams: Map<string, string>
  items: Map<string, string>
}

export interface AssistantContext {
  text: string
  refs: Refs
}

const MAX_CHAPTERS = 60
const MAX_RECENT_EVALS = 15
const HORIZON_DAYS = 21

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

function weekdayName(date: string): string {
  const d = new Date(`${date}T12:00:00`)
  return Number.isNaN(d.getTime()) ? '' : (WEEKDAYS[d.getDay()] ?? '')
}

function clean(s: string): string {
  return s.replace(/[\r\n|]+/g, ' ').trim().slice(0, 120)
}

/** Résumé compact des données de l'élève, avec des références courtes. Aucune donnée personnelle hors scolaire. */
export function buildAssistantContext(data: AppData, today: string): AssistantContext {
  const refs: Refs = { subjects: new Map(), chapters: new Map(), exams: new Map(), items: new Map() }
  const subjectRef = new Map<string, string>()
  const chapterRef = new Map<string, string>()
  const examRef = new Map<string, string>()
  const lines: string[] = []

  const active = data.subjects.filter((s) => !s.isArchived)
  active.forEach((s, i) => {
    const r = `S${i + 1}`
    subjectRef.set(s.id, r)
    refs.subjects.set(r, s.id)
  })

  lines.push(`DATE DU JOUR : ${today} (${weekdayName(today)})`)
  lines.push(
    'CALENDRIER : ' +
      Array.from({ length: 8 }, (_, i) => {
        const d = addDays(today, i)
        return `${weekdayName(d)} ${d}`
      }).join(', ')
  )

  const settings = resolveSettings(data.settings)
  const mode = settings.calculationPreferences.generalAverageMode
  const weights = settings.calculationPreferences.subjectWeights
  const items = subjectAverages(active, data.evaluations)
  const general = generalAverage(items.map((i) => ({ subjectId: i.subjectId, average: i.average })), mode, weights)

  lines.push('', 'MATIÈRES (réf | nom | moyenne /20 | objectif | nombre de notes)')
  for (const it of items) {
    const r = subjectRef.get(it.subjectId)
    if (!r) continue
    const n = data.evaluations.filter((e) => e.subjectId === it.subjectId && e.score !== null && e.score !== undefined).length
    lines.push(`${r} | ${clean(it.name)} | ${it.average === null ? 'aucune note' : formatNote(it.average)} | ${it.targetAverage === null ? '-' : formatNote(it.targetAverage)} | ${n}`)
  }
  lines.push(`Moyenne générale : ${general === null ? 'aucune note' : formatNote(general)}`)

  const chapters = data.chapters
    .filter((c) => subjectRef.has(c.subjectId))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
  const shown = chapters.filter((c) => c.status !== 'mastered').slice(0, MAX_CHAPTERS)
  shown.forEach((c, i) => {
    const r = `C${i + 1}`
    chapterRef.set(c.id, r)
    refs.chapters.set(r, c.id)
  })
  lines.push('', 'CHAPITRES NON MAÎTRISÉS (réf | matière | titre | statut)')
  for (const c of shown) lines.push(`${chapterRef.get(c.id)} | ${subjectRef.get(c.subjectId)} | ${clean(c.title)} | ${c.status}`)

  const exams = [...data.planner.exams].filter((e) => e.date >= today && subjectRef.has(e.subjectId)).sort((a, b) => a.date.localeCompare(b.date))
  exams.forEach((e, i) => {
    const r = `E${i + 1}`
    examRef.set(e.id, r)
    refs.exams.set(r, e.id)
  })
  lines.push('', 'ÉVALUATIONS À VENIR (réf | matière | titre | date | chapitres)')
  for (const e of exams) {
    const ch = e.chapterIds.map((id) => chapterRef.get(id)).filter(Boolean).join(',')
    lines.push(`${examRef.get(e.id)} | ${subjectRef.get(e.subjectId)} | ${clean(e.title)} | ${e.date} | ${ch || '-'}`)
  }

  const last = addDays(today, HORIZON_DAYS)
  const planItems = data.planner.planItems
    .filter((i) => i.date >= today && i.date <= last && i.status !== 'done' && examRef.has(i.examId))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
  planItems.forEach((it, i) => refs.items.set(`P${i + 1}`, it.id))
  lines.push('', 'SÉANCES DE RÉVISION PLANIFIÉES (réf | date | début-fin | statut | évaluation | chapitre)')
  planItems.forEach((it, i) => {
    lines.push(`P${i + 1} | ${it.date} (${weekdayName(it.date)}) | ${it.start}-${it.end} | ${it.status} | ${examRef.get(it.examId)} | ${it.recap ? 'synthèse' : (it.chapterId ? chapterRef.get(it.chapterId) : null) ?? '-'}`)
  })

  const recent = data.evaluations
    .filter((e) => subjectRef.has(e.subjectId) && e.score !== null && e.score !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_RECENT_EVALS)
  lines.push('', 'DERNIÈRES NOTES (matière | date | type | note | coefficient | titre | classe : moyenne, min–max)')
  for (const e of recent) {
    const cls = e.classAverage != null ? `classe ${e.classAverage}${e.classMin != null && e.classMax != null ? ` (${e.classMin}–${e.classMax})` : ''}` : '-'
    lines.push(`${subjectRef.get(e.subjectId)} | ${e.date} | ${e.type} | ${e.score}/${e.maxScore} | ${e.coefficient} | ${clean(e.title)} | ${cls}`)
  }
  const vs = classSummary(data.evaluations.filter((e) => subjectRef.has(e.subjectId)))
  if (vs) lines.push(`ÉCART MOYEN À LA CLASSE : ${formatDiff(vs.diff)} pt sur 20 (${vs.count} notes avec stats de classe)`)

  const streak = computeStreak([...data.revisionSessions.map((r) => r.date), ...data.planner.planItems.filter((i) => i.status === 'done').map((i) => i.date)], today)
  lines.push('', `SÉRIE DE RÉVISION : ${streak.current} jour(s) d'affilée, ${streak.doneToday ? 'révision du jour faite' : 'pas encore révisé aujourd’hui'}`)

  const bac = computeBac(data.planner.bac, data.subjects, data.evaluations)
  if (bac.average !== null) lines.push(`BAC (provisoire, épreuves de cette année exclues) : moyenne ${formatNote(bac.average)}${bac.mention.label ? `, mention ${bac.mention.label}` : ''}`)

  return { text: lines.join('\n'), refs }
}
