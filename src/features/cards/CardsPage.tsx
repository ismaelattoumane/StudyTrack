import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, EmptyState, LoadingState } from '../../components/ui'
import { useStudy } from '../../hooks/useStudy'
import { answerCard, dueCards, shuffled } from '../../services/flashcards'
import { CardSession, type SessionCard } from '../subjects/CardSession'
import { currentMoment } from '../planning/planningActions'

/** Toutes les fiches à revoir aujourd'hui, tous chapitres confondus. */
export function CardsPage() {
  const { data, study, mutate } = useStudy()
  const [session, setSession] = useState<SessionCard[] | null>(null)
  if (!data || !study) return <LoadingState error={null} />

  const today = currentMoment().date
  const due = dueCards(study.decks, today)
  const total = Object.values(study.decks).reduce((n, d) => n + d.cards.length, 0)
  const label = (chapterId: string) => {
    const ch = data.chapters.find((c) => c.id === chapterId)
    const sub = ch ? data.subjects.find((s) => s.id === ch.subjectId)?.name : null
    return ch ? [sub, ch.title].filter(Boolean).join(' · ') : undefined
  }

  function start() {
    setSession(shuffled(due).map((d) => ({ key: `${d.chapterId}|${d.index}`, q: d.card.q, a: d.card.a, label: label(d.chapterId) })))
  }
  async function onAnswer(c: SessionCard, correct: boolean) {
    const [chapterId, index] = c.key.split('|')
    if (!chapterId) return
    await mutate((st) => {
      const d = st.decks[chapterId]
      return d ? { ...st, decks: { ...st.decks, [chapterId]: answerCard(d, Number(index), correct, currentMoment().date) } } : st
    })
  }

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">🃏 Fiches du jour</h1>
      {session ? (
        <Card><CardSession cards={session} onAnswer={onAnswer} onDone={() => setSession(null)} /></Card>
      ) : total === 0 ? (
        <Card>
          <EmptyState title="Pas encore de fiches" description="Ouvre un chapitre, touche « Fiches » et laisse l’IA en créer depuis le titre, un texte ou une photo de ton cours." />
          <div className="mt-3 flex justify-center"><Link to="/subjects" className="font-semibold text-accent underline">Aller aux matières</Link></div>
        </Card>
      ) : due.length === 0 ? (
        <Card><p className="text-center text-xl font-bold">✅ Tout est à jour</p><p className="mt-1 text-center text-sm text-text-secondary">{total} fiches au total. Reviens demain !</p></Card>
      ) : (
        <Card>
          <p className="text-center text-3xl font-extrabold">{due.length} fiche{due.length > 1 ? 's' : ''}</p>
          <p className="mt-1 text-center text-sm text-text-secondary">à revoir aujourd’hui sur {total}</p>
          <div className="mt-4 flex justify-center"><Button onClick={start}>▶️ Commencer</Button></div>
        </Card>
      )}
    </div>
  )
}
