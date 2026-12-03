import { z } from 'zod'
import type { AppData } from '../../app/providers/appDataContext'
import type { EvaluationInput, RevisionSessionInput } from '../../types/schemas'
import { evaluationSchema, revisionSessionSchema, upcomingExamSchema } from '../../types/schemas'
import type { UpcomingExam } from '../../types/planner'
import { checkItemPlacement } from '../planner'
import { formatDay } from '../../utils/format'
import type { Refs } from './context'

const ref = z.string().trim().regex(/^[A-Za-z]\d{1,3}$/, 'référence invalide').transform((s) => s.toUpperCase())
const num = z.union([z.number(), z.string().trim().regex(/^\d+([.,]\d+)?$/).transform((v) => Number(v.replace(',', '.')))])
const time = z.string().trim().regex(/^\d{1,2}:\d{2}$/).transform((t) => (t.length === 4 ? `0${t}` : t))
const date = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/)

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('move_plan_item'), item: ref, date, start: time, end: time }),
  z.object({ type: z.literal('delete_plan_item'), item: ref }),
  z.object({ type: z.literal('log_revision'), subject: ref, chapter: ref.nullish(), date: date.nullish(), minutes: num }),
  z.object({
    type: z.literal('add_evaluation'),
    subject: ref,
    title: z.string().trim().min(1).max(200),
    score: num,
    max: num.nullish(),
    coef: num.nullish(),
    kind: z.enum(['DS', 'DM', 'oral', 'interrogation', 'projet']).nullish(),
    date: date.nullish(),
  }),
  z.object({ type: z.literal('add_exam'), subject: ref, title: z.string().trim().min(1).max(200), date }),
])

export type AssistantAction = z.infer<typeof actionSchema>

export interface ParsedReply {
  /** Texte à afficher (balises d'action retirées). */
  text: string
  actions: AssistantAction[]
  /** Actions ignorées car mal formées. */
  rejected: number
}

const MAX_ACTIONS = 5

/** Extrait les blocs <action>{…}</action> d'une réponse. Tout ce qui n'est pas valide est ignoré. */
export function parseReply(raw: string): ParsedReply {
  const actions: AssistantAction[] = []
  let rejected = 0
  const re = /<action>([\s\S]*?)<\/action>/gi
  for (const m of raw.matchAll(re)) {
    if (actions.length >= MAX_ACTIONS) {
      rejected++
      continue
    }
    try {
      const parsed = actionSchema.safeParse(JSON.parse((m[1] ?? '').trim()))
      if (parsed.success) actions.push(parsed.data)
      else rejected++
    } catch {
      rejected++
    }
  }
  const text = raw.replace(re, '').replace(/<\/?action>/gi, '').replace(/\n{3,}/g, '\n\n').trim()
  return { text, actions, rejected }
}

export type Resolved =
  | { kind: 'move'; label: string; itemId: string; after: { date: string; start: string; end: string } }
  | { kind: 'delete_item'; label: string; itemId: string }
  | { kind: 'log_revision'; label: string; input: RevisionSessionInput }
  | { kind: 'add_evaluation'; label: string; input: EvaluationInput }
  | { kind: 'add_exam'; label: string; exam: UpcomingExam }

export type Resolution = { ok: true; resolved: Resolved } | { ok: false; reason: string }

const fail = (reason: string): Resolution => ({ ok: false, reason })

/**
 * Transforme une action de l'IA en opération concrète et vérifiée (références inconnues, dates passées,
 * chevauchements… sont refusés). Aucune écriture ici : l'élève doit encore valider.
 */
export function resolveAction(action: AssistantAction, refs: Refs, data: AppData, today: string): Resolution {
  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? '?'

  switch (action.type) {
    case 'move_plan_item': {
      const id = refs.items.get(action.item)
      const item = id ? data.planner.planItems.find((i) => i.id === id) : undefined
      if (!item) return fail('Séance introuvable')
      if (action.date < today) return fail('Cette date est déjà passée')
      const exam = data.planner.exams.find((e) => e.id === item.examId)
      const problem = checkItemPlacement({ id: item.id, date: action.date, start: action.start, end: action.end }, data.planner.schedule, data.planner.planItems, exam?.date ?? null)
      if (problem) return fail(problem)
      return { ok: true, resolved: { kind: 'move', itemId: item.id, after: { date: action.date, start: action.start, end: action.end }, label: `🗓️ Déplacer la séance du ${formatDay(item.date)} ${item.start} → ${formatDay(action.date)} ${action.start}–${action.end}` } }
    }
    case 'delete_plan_item': {
      const id = refs.items.get(action.item)
      const item = id ? data.planner.planItems.find((i) => i.id === id) : undefined
      if (!item) return fail('Séance introuvable')
      return { ok: true, resolved: { kind: 'delete_item', itemId: item.id, label: `🗑️ Supprimer la séance du ${formatDay(item.date)} ${item.start}–${item.end}` } }
    }
    case 'log_revision': {
      const subjectId = refs.subjects.get(action.subject)
      if (!subjectId) return fail('Matière introuvable')
      const chapterId = action.chapter ? refs.chapters.get(action.chapter) : undefined
      if (action.chapter && !chapterId) return fail('Chapitre introuvable')
      const d = action.date ?? today
      if (d > today) return fail('Une révision faite ne peut pas être dans le futur')
      const input = { subjectId, chapterId: chapterId ?? null, date: d, duration: action.minutes, comment: null, masteryBefore: null, masteryAfter: null }
      if (!(action.minutes > 0 && action.minutes <= 600)) return fail('Durée invalide')
      const parsed = revisionSessionSchema.safeParse(input)
      if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Révision invalide')
      return { ok: true, resolved: { kind: 'log_revision', input: parsed.data, label: `✏️ Noter une révision de ${action.minutes} min en ${subjectName(subjectId)} (${formatDay(d)})` } }
    }
    case 'add_evaluation': {
      const subjectId = refs.subjects.get(action.subject)
      if (!subjectId) return fail('Matière introuvable')
      const max = action.max ?? 20
      if (action.score < 0 || action.score > max) return fail(`Note impossible : ${action.score}/${max}`)
      const input = {
        subjectId,
        title: action.title,
        score: action.score,
        maxScore: max,
        coefficient: action.coef ?? data.subjects.find((s) => s.id === subjectId)?.defaultCoefficient ?? 1,
        type: action.kind ?? 'DS',
        date: action.date ?? today,
        chapterId: null,
        comment: null,
      }
      const parsed = evaluationSchema.safeParse(input)
      if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Note invalide')
      return { ok: true, resolved: { kind: 'add_evaluation', input: parsed.data, label: `📝 Ajouter ${action.score}/${max} en ${subjectName(subjectId)} (${action.title}, coef ${parsed.data.coefficient})` } }
    }
    case 'add_exam': {
      const subjectId = refs.subjects.get(action.subject)
      if (!subjectId) return fail('Matière introuvable')
      if (action.date < today) return fail('Cette date est déjà passée')
      const exam = { id: 'pending', subjectId, title: action.title, date: action.date, chapterIds: [], notionIds: [] }
      const parsed = upcomingExamSchema.safeParse(exam)
      if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Évaluation invalide')
      return { ok: true, resolved: { kind: 'add_exam', exam: parsed.data, label: `📌 Ajouter l’éval « ${action.title} » en ${subjectName(subjectId)} le ${formatDay(action.date)}` } }
    }
    default:
      return fail('Action inconnue')
  }
}
