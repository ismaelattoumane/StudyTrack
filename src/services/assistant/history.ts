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

export interface Conversation {
  id: string
  title: string
  updatedAt: string
  messages: Message[]
}

export interface ChatStore {
  /** Conversation affichée. Si elle n'est pas dans la liste, c'est un brouillon vide. */
  activeId: string
  conversations: Conversation[]
}

const STORE_KEY = 'studytrack.chats'
const LEGACY_KEY = 'studytrack.chat'
const MAX_CONVERSATIONS = 20
const TITLE_LENGTH = 40
export const DEFAULT_TITLE = 'Nouvelle conversation'

export function titleFrom(messages: Message[]): string {
  const first = messages.find((m) => m.role === 'user')?.text.replace(/\s+/g, ' ').trim()
  if (!first) return DEFAULT_TITLE
  return first.length > TITLE_LENGTH ? `${first.slice(0, TITLE_LENGTH - 1)}…` : first
}

/** Garde les conversations non vides, les plus récentes d'abord, et au plus MAX_CONVERSATIONS. */
export function normalizeConversations(list: Conversation[]): Conversation[] {
  return list
    .filter((c) => c.messages.length > 0)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, MAX_CONVERSATIONS)
}

export function restoreStore(raw: unknown, newId: () => string): ChatStore {
  const conversations: Conversation[] = []
  let activeId: string | null = null
  if (isObject(raw)) {
    if (typeof raw.activeId === 'string') activeId = raw.activeId
    if (Array.isArray(raw.conversations)) {
      for (const c of raw.conversations) {
        if (!isObject(c) || typeof c.id !== 'string' || typeof c.updatedAt !== 'string') continue
        const messages = restoreMessages(c.messages)
        if (messages.length === 0) continue
        conversations.push({ id: c.id, title: typeof c.title === 'string' && c.title.trim() !== '' ? c.title.slice(0, 80) : titleFrom(messages), updatedAt: c.updatedAt, messages })
      }
    }
  }
  const list = normalizeConversations(conversations)
  return { activeId: activeId ?? list[0]?.id ?? newId(), conversations: list }
}

export function loadStore(): ChatStore {
  const newId = () => crypto.randomUUID()
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return restoreStore(JSON.parse(raw), newId)
    // ancienne version : une seule conversation
    const legacy = restoreMessages(JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '[]'))
    if (legacy.length > 0) {
      const id = newId()
      return { activeId: id, conversations: [{ id, title: titleFrom(legacy), updatedAt: new Date().toISOString(), messages: legacy }] }
    }
  } catch {
    // données illisibles : on repart de zéro
  }
  return { activeId: newId(), conversations: [] }
}

export function saveStore(store: ChatStore): void {
  try {
    const conversations = normalizeConversations(store.conversations).map((c) => ({
      ...c,
      messages: c.messages.slice(-MAX_MESSAGES).map((m) => ({ ...m, actions: m.actions.map((a) => ({ id: a.id, resolution: a.resolution, status: a.status, error: a.error })) })),
    }))
    if (conversations.length === 0) localStorage.removeItem(STORE_KEY)
    else localStorage.setItem(STORE_KEY, JSON.stringify({ activeId: store.activeId, conversations }))
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    // stockage indisponible : les conversations restent visibles pour la session
  }
}
