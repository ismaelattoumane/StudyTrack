import type { ChatMessage } from './assistant/client'

export interface Flashcard {
  q: string
  a: string
}

export interface Deck {
  cards: Flashcard[]
  /** ISO. */
  updatedAt: string
}

export const MAX_CARDS = 12
const MAX_LEN = 400
const KEY = 'studytrack.flashcards'

/** Messages envoyés à l'IA pour fabriquer les fiches d'un chapitre. */
export function buildFlashcardMessages(input: { subject: string; chapter: string; description: string | null; notions: string[]; count: number }): ChatMessage[] {
  const count = Math.max(3, Math.min(MAX_CARDS, Math.round(input.count)))
  const lines = [`Matière : ${input.subject}`, `Chapitre : ${input.chapter}`]
  if (input.description) lines.push(`Description : ${input.description}`)
  if (input.notions.length > 0) lines.push(`Notions : ${input.notions.join(' ; ')}`)
  return [
    {
      role: 'system',
      content: `Tu crées des fiches de révision (question / réponse) pour un lycéen de terminale. Réponds UNIQUEMENT par un tableau JSON, sans texte autour, de ${count} objets de la forme {"q":"question courte","a":"réponse courte"}. Questions précises, réponses de 1 à 2 phrases maximum, en français. Appuie-toi sur les notions données ; si elles manquent, reste sur le programme officiel du chapitre. N'invente pas de chiffres ou de dates incertains.`,
    },
    { role: 'user', content: lines.join('\n') },
  ]
}

function clean(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.replace(/\s+/g, ' ').trim()
  return s.length > 0 && s.length <= MAX_LEN ? s : null
}

/** Extrait les fiches de la réponse de l'IA (tolère le texte autour et les blocs ```json). Renvoie [] si rien d'exploitable. */
export function parseFlashcards(reply: string): Flashcard[] {
  const start = reply.indexOf('[')
  const end = reply.lastIndexOf(']')
  if (start < 0 || end <= start) return []
  let raw: unknown
  try {
    raw = JSON.parse(reply.slice(start, end + 1))
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: Flashcard[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const q = clean(o.q ?? o.question)
    const a = clean(o.a ?? o.answer ?? o.reponse ?? o['réponse'])
    if (!q || !a) continue
    const k = q.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ q, a })
    if (out.length >= MAX_CARDS) break
  }
  return out
}

function readAll(): Record<string, Deck> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Deck>) : {}
  } catch {
    return {}
  }
}

export function loadDeck(chapterId: string): Deck | null {
  const d = readAll()[chapterId]
  if (!d || !Array.isArray(d.cards)) return null
  const cards = d.cards.filter((c) => clean(c?.q) && clean(c?.a))
  return cards.length > 0 ? { cards, updatedAt: String(d.updatedAt ?? '') } : null
}

export function saveDeck(chapterId: string, cards: Flashcard[]): void {
  try {
    const all = readAll()
    if (cards.length === 0) delete all[chapterId]
    else all[chapterId] = { cards, updatedAt: new Date().toISOString() }
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* stockage indisponible : les fiches restent affichées pour cette session */
  }
}

/** Mélange (Fisher-Yates) sans modifier l'entrée. */
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}
