import { useRef, useState } from 'react'
import { Alert, Button, Modal } from '../../components/ui'
import { askAssistant } from '../../services/assistant/client'
import { buildFlashcardMessages, loadDeck, parseFlashcards, saveDeck, shuffled, type Flashcard } from '../../services/flashcards'
import type { Chapter, Notion, Subject } from '../../types'

interface Props {
  subject: Subject
  chapter: Chapter
  notions: Notion[]
  onClose: () => void
}

/** Fiches questions/réponses d'un chapitre, générées par l'IA puis révisées en retournant les cartes. */
export function FlashcardsModal({ subject, chapter, notions, onClose }: Props) {
  const [cards, setCards] = useState<Flashcard[]>(() => loadDeck(chapter.id)?.cards ?? [])
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i))
  const [pos, setPos] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)

  async function generate() {
    setLoading(true)
    setError(null)
    abort.current = new AbortController()
    try {
      const reply = await askAssistant(
        buildFlashcardMessages({ subject: subject.name, chapter: chapter.title, description: chapter.description ?? null, notions: notions.map((n) => n.title), count: 8 }),
        abort.current.signal
      )
      const parsed = parseFlashcards(reply)
      if (parsed.length === 0) throw new Error('L’IA n’a pas renvoyé de fiches lisibles. Réessaie.')
      saveDeck(chapter.id, parsed)
      setCards(parsed)
      setOrder(shuffled(parsed.map((_, i) => i)))
      setPos(0)
      setFlipped(false)
      setKnown(new Set())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur inconnue')
    } finally {
      setLoading(false)
    }
  }

  function next(wasKnown: boolean) {
    const idx = order[pos]
    if (idx !== undefined && wasKnown) setKnown((k) => new Set(k).add(idx))
    setFlipped(false)
    setPos((p) => p + 1)
  }

  function restart(onlyMissed: boolean) {
    const ids = cards.map((_, i) => i).filter((i) => !onlyMissed || !known.has(i))
    setOrder(shuffled(ids))
    setPos(0)
    setFlipped(false)
    if (!onlyMissed) setKnown(new Set())
  }

  const done = cards.length > 0 && pos >= order.length
  const card = cards[order[pos] ?? -1]

  return (
    <Modal open title={`🃏 Fiches · ${chapter.title}`} onClose={() => { abort.current?.abort(); onClose() }}>
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        {cards.length === 0 && !loading && (
          <p className="text-sm text-text-secondary">Aucune fiche pour ce chapitre. L’IA peut en créer 8 à partir du titre et de tes notions.</p>
        )}
        {loading && <p role="status" className="skeleton h-40 p-4 text-center">⏳ L’IA prépare tes fiches…</p>}

        {card && !done && !loading && (
          <>
            <p className="text-center text-sm text-text-secondary">Fiche {pos + 1} / {order.length}</p>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`flex min-h-48 w-full items-center justify-center rounded-3xl border-2 p-6 text-center text-xl font-bold focus:outline-none focus:ring-2 focus:ring-accent ${flipped ? 'border-success bg-interactive' : 'border-accent bg-surface'}`}
              aria-live="polite"
            >
              {flipped ? card.a : card.q}
            </button>
            {!flipped ? (
              <p className="text-center text-xs text-text-secondary">Touche la carte pour voir la réponse</p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Button variant="secondary" onClick={() => next(false)}>🔁 À revoir</Button>
                <Button onClick={() => next(true)}>✅ Je savais</Button>
              </div>
            )}
          </>
        )}

        {done && !loading && (
          <div className="space-y-3 text-center">
            <p className="text-2xl font-bold">🎉 {known.size} / {cards.length} sues</p>
            <div className="flex flex-wrap justify-center gap-2">
              {known.size < cards.length && <Button onClick={() => restart(true)}>Revoir les {cards.length - known.size} ratées</Button>}
              <Button variant="secondary" onClick={() => restart(false)}>Tout refaire</Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button variant={cards.length === 0 ? 'primary' : 'secondary'} onClick={() => void generate()} disabled={loading}>
            {cards.length === 0 ? '✨ Générer les fiches' : '✨ Nouvelles fiches'}
          </Button>
          <Button variant="ghost" onClick={onClose}>Fermer</Button>
        </div>
      </div>
    </Modal>
  )
}
