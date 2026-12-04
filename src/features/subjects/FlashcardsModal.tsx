import { useRef, useState } from 'react'
import { Alert, Button, Modal, Textarea } from '../../components/ui'
import { useStudy } from '../../hooks/useStudy'
import { askAssistant } from '../../services/assistant/client'
import { answerCard, buildFlashcardMessages, dueCards, MAX_SOURCE_CHARS, mergeCards, parseFlashcards, shuffled } from '../../services/flashcards'
import { photoToDataUrl, transcribePhoto } from '../../services/vision'
import type { Chapter, Notion, Subject } from '../../types'
import { currentMoment } from '../planning/planningActions'
import { CardSession, type SessionCard } from './CardSession'

interface Props {
  subject: Subject
  chapter: Chapter
  notions: Notion[]
  onClose: () => void
}

type Source = 'title' | 'text' | 'photo'

/** Fiches d'un chapitre : générées par l'IA (titre, texte collé ou photo), puis révisées avec une révision espacée. */
export function FlashcardsModal({ subject, chapter, notions, onClose }: Props) {
  const { study, mutate } = useStudy()
  const deck = study?.decks[chapter.id]
  const cards = deck?.cards ?? []
  const today = currentMoment().date
  const due = dueCards({ [chapter.id]: { cards, updatedAt: '' } }, today)

  const [session, setSession] = useState<SessionCard[] | null>(null)
  const [source, setSource] = useState<Source>('title')
  const [text, setText] = useState('')
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)

  async function generate(sourceText: string) {
    const reply = await askAssistant(
      buildFlashcardMessages({ subject: subject.name, chapter: chapter.title, description: chapter.description ?? null, notions: notions.map((n) => n.title), count: 8, source: sourceText }),
      abort.current?.signal
    )
    const parsed = parseFlashcards(reply)
    if (parsed.length === 0) throw new Error('L’IA n’a pas renvoyé de fiches lisibles. Réessaie.')
    const err = await mutate((st) => ({ ...st, decks: { ...st.decks, [chapter.id]: { cards: mergeCards(st.decks[chapter.id]?.cards ?? [], parsed), updatedAt: new Date().toISOString() } } }))
    if (err) throw new Error(err)
  }

  async function run(kind: Source, file?: File) {
    setError(null)
    abort.current = new AbortController()
    try {
      let sourceText = ''
      if (kind === 'text') {
        sourceText = text
        if (sourceText.trim().length < 30) throw new Error('Colle un peu plus de texte (30 caractères au moins).')
      }
      if (kind === 'photo') {
        if (!file) return
        setLoading('📷 Lecture de la photo…')
        sourceText = await transcribePhoto(await photoToDataUrl(file), abort.current.signal)
        setText(sourceText.slice(0, MAX_SOURCE_CHARS))
      }
      setLoading('✨ L’IA prépare tes fiches…')
      await generate(sourceText)
      setText('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur inconnue')
    } finally {
      setLoading(null)
    }
  }

  function startSession(list: { index: number; card: { q: string; a: string } }[]) {
    setSession(shuffled(list).map((x) => ({ key: String(x.index), q: x.card.q, a: x.card.a })))
  }

  async function onAnswer(c: SessionCard, correct: boolean) {
    await mutate((st) => {
      const d = st.decks[chapter.id]
      return d ? { ...st, decks: { ...st.decks, [chapter.id]: answerCard(d, Number(c.key), correct, currentMoment().date) } } : st
    })
  }

  const close = () => {
    abort.current?.abort()
    onClose()
  }

  return (
    <Modal open title={`🃏 Fiches · ${chapter.title}`} onClose={close}>
      <div className="space-y-4">
        {session ? (
          <CardSession cards={session} onAnswer={onAnswer} onDone={() => setSession(null)} />
        ) : (
          <>
            {error && <Alert tone="error">{error}</Alert>}

            {cards.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-text-secondary">{cards.length} fiche{cards.length > 1 ? 's' : ''} · <strong className="text-text">{due.length} à revoir aujourd’hui</strong></p>
                <div className="flex flex-wrap gap-2">
                  {due.length > 0 && <Button onClick={() => startSession(due)}>▶️ Réviser les {due.length}</Button>}
                  <Button variant="secondary" onClick={() => startSession(cards.map((card, index) => ({ index, card })))}>Tout réviser</Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-text-secondary">Aucune fiche pour ce chapitre. L’IA peut en créer à partir du titre, d’un texte collé ou d’une photo de ton cours.</p>
            )}

            <div className="space-y-3 border-t border-border pt-3">
              <p className="font-semibold">{cards.length > 0 ? '✨ Ajouter des fiches' : '✨ Créer des fiches'}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Source des fiches">
                {([['title', '🏷️ Du titre'], ['text', '📋 Texte collé'], ['photo', '📷 Photo']] as const).map(([v, l]) => (
                  <Button key={v} size="sm" variant={source === v ? 'primary' : 'secondary'} onClick={() => setSource(v)}>{l}</Button>
                ))}
              </div>

              {source === 'text' && <Textarea label="Colle ton cours" value={text} onChange={(e) => setText(e.target.value)} rows={6} />}
              {source === 'text' && <p className="text-xs text-text-secondary">{text.length} / {MAX_SOURCE_CHARS} caractères pris en compte</p>}
              {source === 'photo' && (
                <label className="block text-sm font-medium text-text-secondary">
                  Photo de ta page de cours
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={loading !== null}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      e.target.value = ''
                      if (f) void run('photo', f)
                    }}
                    className="mt-1 block w-full text-sm"
                  />
                </label>
              )}

              {loading && <p role="status" className="skeleton p-3 text-center">{loading}</p>}
              {source !== 'photo' && (
                <Button onClick={() => void run(source)} disabled={loading !== null}>
                  {source === 'title' ? '✨ Générer à partir du titre' : '✨ Générer depuis le texte'}
                </Button>
              )}
              {source === 'photo' && <p className="text-xs text-text-secondary">Les fiches se créent dès que tu choisis la photo. Le texte lu est gardé dans « Texte collé » pour le vérifier.</p>}
            </div>
          </>
        )}
        <div className="flex justify-end border-t border-border pt-3">
          <Button variant="ghost" onClick={close}>Fermer</Button>
        </div>
      </div>
    </Modal>
  )
}
