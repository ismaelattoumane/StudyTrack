import type { Resolution } from './actions'
import type { Undo } from './execute'

export type ActionStatus = 'pending' | 'done' | 'cancelled' | 'undone' | 'error' | 'expired'

export interface ActionCard {
  id: string
  resolution: Resolution
  status: ActionStatus
  error?: string
  /** Jamais conservé après un rechargement. */
  undo?: Undo
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  text: string
  actions: ActionCard[]
  rejected: number
}

const KEY = 'studytrack.chat'
const MAX_MESSAGES = 40
const STATUSES: ActionStatus[] = ['pending', 'done', 'cancelled', 'undone', 'error', 'expired']

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/**
 * Relit un historique enregistré. Tout ce qui est invalide est écarté ; une proposition encore « en attente »
 * devient « expirée » (les données ont pu changer), pour ne jamais exécuter une action périmée.
 */
export function restoreMessages(raw: unknown): Message[] {
  if (!Array.isArray(raw)) return []
  const out: Message[] = []
  for (const m of raw.slice(-MAX_MESSAGES)) {
    if (!isObject(m) || (m.role !== 'user' && m.role !== 'assistant') || typeof m.text !== 'string' || typeof m.id !== 'string') continue
    const actions: ActionCard[] = []
    if (Array.isArray(m.actions)) {
      for (const a of m.actions) {
        if (!isObject(a) || typeof a.id !== 'string' || !isObject(a.resolution) || typeof a.resolution.ok !== 'boolean') continue
        const status = STATUSES.includes(a.status as ActionStatus) ? (a.status as ActionStatus) : 'expired'
        actions.push({
          id: a.id,
          resolution: a.resolution as unknown as Resolution,
          status: status === 'pending' ? 'expired' : status,
          ...(typeof a.error === 'string' ? { error: a.error } : {}),
        })
      }
    }
    out.push({ id: m.id, role: m.role, text: m.text.slice(0, 4000), actions, rejected: typeof m.rejected === 'number' ? m.rejected : 0 })
  }
  return out
}

export function loadHistory(): Message[] {
  try {
    return restoreMessages(JSON.parse(localStorage.getItem(KEY) ?? '[]'))
  } catch {
    return []
  }
}

export function saveHistory(messages: Message[]): void {
  try {
    if (messages.length === 0) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, JSON.stringify(messages.slice(-MAX_MESSAGES).map((m) => ({ ...m, actions: m.actions.map((a) => ({ id: a.id, resolution: a.resolution, status: a.status, error: a.error })) }))))
  } catch {
    // stockage indisponible : la conversation reste visible pour la session
  }
}
