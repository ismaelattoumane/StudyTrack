import { useState } from 'react'
import { Button } from '../../components/ui'

export interface SessionCard {
  key: string
  q: string
  a: string
  /** Petit texte au-dessus (matière · chapitre). */
  label?: string
}

interface Props {
  cards: SessionCard[]
  /** Appelée à chaque réponse (le calendrier de révision se met à jour). */
  onAnswer: (card: SessionCard, correct: boolean) => Promise<void> | void
  onDone: () => void
}

/** Carte à retourner, puis « Je savais » / « À revoir ». */
export function CardSession({ cards, onAnswer, onDone }: Props) {
  const [pos, setPos] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState(0)
  const [busy, setBusy] = useState(false)
  const card = cards[pos]

  async function answer(correct: boolean) {
    if (!card || busy) return
    setBusy(true)
    await onAnswer(card, correct)
    setBusy(false)
    if (correct) setKnown((k) => k + 1)
    setFlipped(false)
    setPos((p) => p + 1)
  }

  if (!card) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-2xl font-bold">🎉 {known} / {cards.length} sues</p>
        <p className="text-sm text-text-secondary">Les fiches ratées reviennent demain, les réussies de plus en plus espacées.</p>
        <Button onClick={onDone}>Terminer</Button>
      </div>
    )
  }
  return (
    <div className="space-y-4">
      <p className="text-center text-sm text-text-secondary">Fiche {pos + 1} / {cards.length}{card.label ? ` · ${card.label}` : ''}</p>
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
          <Button variant="secondary" disabled={busy} onClick={() => void answer(false)}>🔁 À revoir</Button>
          <Button disabled={busy} onClick={() => void answer(true)}>✅ Je savais</Button>
        </div>
      )}
    </div>
  )
}
