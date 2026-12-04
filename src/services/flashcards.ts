import type { ChatMessage } from './assistant/client'

import { isDue, nextSchedule } from './leitner'
import type { StoredCard, StoredDeck } from '../types/study'

export type Flashcard = StoredCard
export type Deck = StoredDeck

export const MAX_CARDS = 12
const MAX_LEN = 400

/** Messages envoyés à l'IA pour fabriquer les fiches d'un chapitre. */
export const MAX_SOURCE_CHARS = 6000

export function buildFlashcardMessages(input: { subject: string; chapter: string; description: string | null; notions: string[]; count: number; source?: string }): ChatMessage[] {
  const count = Math.max(3, Math.min(MAX_CARDS, Math.round(input.count)))
  const lines = [`Matière : ${input.subject}`, `Chapitre : ${input.chapter}`]
  if (input.description) lines.push(`Description : ${input.description}`)
  if (input.notions.length > 0) lines.push(`Notions : ${input.notions.join(' ; ')}`)
  const source = (input.source ?? '').trim().slice(0, MAX_SOURCE_CHARS)
  if (source) lines.push(`Texte du cours (base-toi uniquement sur ce texte) :\n${source}`)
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

const LEGACY_KEY = 'studytrack.flashcards'

/** Anciennes fiches (stockées seulement sur l'appareil) : à recopier dans les données synchronisées, une fois. */
export function readLegacyDecks(): Record<string, Deck> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}')
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: Record<string, Deck> = {}
    for (const [id, d] of Object.entries(v as Record<string, Deck>)) {
      const cards = Array.isArray(d?.cards) ? d.cards.filter((c) => clean(c?.q) && clean(c?.a)).map((c) => ({ q: c.q, a: c.a })) : []
      if (cards.length > 0) out[id] = { cards, updatedAt: String(d.updatedAt ?? '') }
    }
    return out
  } catch {
    return {}
  }
}

export function clearLegacyDecks(): void {
  try {
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    /* rien à nettoyer */
  }
}

/** Ajoute les nouvelles fiches aux anciennes (sans doublon de question) ; les anciennes gardent leur calendrier de révision. */
export function mergeCards(existing: Flashcard[], fresh: Flashcard[], max = 60): Flashcard[] {
  const seen = new Set(existing.map((c) => c.q.toLowerCase()))
  const added = fresh.filter((c) => {
    const k = c.q.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  return [...existing, ...added].slice(0, max)
}

export interface DueCard {
  chapterId: string
  index: number
  card: Flashcard
}

/** Fiches à revoir aujourd'hui (jamais vues ou échéance atteinte), tous chapitres confondus, les plus en retard d'abord. */
export function dueCards(decks: Record<string, Deck>, today: string): DueCard[] {
  const out: DueCard[] = []
  for (const [chapterId, deck] of Object.entries(decks)) deck.cards.forEach((card, index) => isDue(card, today) && out.push({ chapterId, index, card }))
  return out.sort((a, b) => (a.card.due ?? '').localeCompare(b.card.due ?? ''))
}

/** Enregistre la réponse à une fiche : boîte et prochaine échéance mises à jour. */
export function answerCard(deck: Deck, index: number, correct: boolean, today: string): Deck {
  return { ...deck, cards: deck.cards.map((c, i) => (i === index ? { ...c, ...nextSchedule(c.box, correct, today) } : c)) }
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
