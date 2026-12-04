import { useEffect, useRef } from 'react'
import { useStudy } from './useStudy'
import { clearLegacyDecks, mergeCards, readLegacyDecks } from '../services/flashcards'

/** Une seule fois : recopie les anciennes fiches (stockées sur l'appareil) dans les données synchronisées. */
export function useLegacyDecks(): void {
  const { study, mutate } = useStudy()
  const done = useRef(false)
  const ready = study !== null
  useEffect(() => {
    if (!ready || done.current) return
    done.current = true
    const legacy = readLegacyDecks()
    if (Object.keys(legacy).length === 0) return
    void mutate((st) => {
      const decks = { ...st.decks }
      for (const [id, d] of Object.entries(legacy)) decks[id] = { cards: mergeCards(decks[id]?.cards ?? [], d.cards), updatedAt: d.updatedAt || new Date().toISOString() }
      return { ...st, decks }
    }).then((err) => {
      if (!err) clearLegacyDecks()
    })
  }, [ready, mutate])
}
