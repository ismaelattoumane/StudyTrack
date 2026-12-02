import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Alert, Button, Card, LoadingState } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { askAssistant, NOT_CONFIGURED, type ChatMessage } from '../../services/assistant/client'
import { buildAssistantContext } from '../../services/assistant/context'
import { parseReply, resolveAction } from '../../services/assistant/actions'
import { executeResolved, type Undo } from '../../services/assistant/execute'
import { QUICK_QUESTIONS, systemPrompt } from '../../services/assistant/prompt'
import { loadConfig } from '../../services/sync/syncStore'
import { loadHistory, saveHistory, type ActionCard, type Message } from '../../services/assistant/history'
import { Markdown } from '../../components/Markdown'
import { currentMoment } from '../planning/planningActions'

const MAX_HISTORY = 6

export function AssistantPage() {
  const { data, error, run } = useAppData()
  const [messages, setMessages] = useState<Message[]>(() => loadHistory())
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [configured] = useState(() => loadConfig() !== null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    saveHistory(messages)
  }, [messages])

  if (!data) return <LoadingState error={error} />

  function scrollDown() {
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50)
  }

  async function send(question: string) {
    const q = question.trim()
    if (!q || busy || !data) return
    setProblem(null)
    setInput('')
    const userMsg: Message = { id: crypto.randomUUID(), role: 'user', text: q, actions: [], rejected: 0 }
    const history = [...messages, userMsg]
    setMessages(history)
    setBusy(true)
    scrollDown()
    try {
      const today = currentMoment().date
      const ctx = buildAssistantContext(data, today)
      const chat: ChatMessage[] = [
        { role: 'system', content: systemPrompt(ctx) },
        ...history.slice(-MAX_HISTORY).map((m) => ({ role: m.role, content: m.text })),
      ]
      const raw = await askAssistant(chat)
      const parsed = parseReply(raw)
      const actions: ActionCard[] = parsed.actions.map((a) => ({ id: crypto.randomUUID(), resolution: resolveAction(a, ctx.refs, data, today), status: 'pending' }))
      setMessages((m) => [...m, { id: crypto.randomUUID(), role: 'assistant', text: parsed.text || 'Voilà ce que je propose :', actions, rejected: parsed.rejected }])
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Erreur inconnue')
    } finally {
      setBusy(false)
      scrollDown()
    }
  }

  function patchAction(messageId: string, actionId: string, patch: Partial<ActionCard>) {
    setMessages((all) => all.map((m) => (m.id === messageId ? { ...m, actions: m.actions.map((a) => (a.id === actionId ? { ...a, ...patch } : a)) } : m)))
  }

  async function apply(messageId: string, card: ActionCard) {
    if (!card.resolution.ok) return
    const resolved = card.resolution.resolved
    let undo: Undo | undefined
    const err = await run(async () => {
      undo = await executeResolved(resolved, storage)
    })
    if (err) patchAction(messageId, card.id, { status: 'error', error: err })
    else patchAction(messageId, card.id, { status: 'done', undo })
  }

  async function undoAction(messageId: string, card: ActionCard) {
    if (!card.undo) return
    const undo = card.undo
    const err = await run(() => undo())
    if (err) patchAction(messageId, card.id, { error: err })
    else patchAction(messageId, card.id, { status: 'undone', undo: undefined, error: undefined })
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void send(input)
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">🤖 Assistant</h1>
        {messages.length > 0 && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => { setMessages([]); setProblem(null) }}>🗑️ Nouvelle conversation</Button>
        )}
      </div>

      {!configured && (
        <Alert tone="warning">
          {NOT_CONFIGURED} <Link to="/settings" className="underline">Ouvrir Paramètres</Link>
        </Alert>
      )}

      {messages.length === 0 && (
        <Card>
          <p className="mb-3 text-lg font-semibold">Pose-moi une question 👇</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => void send(q)}
                className="pop min-h-14 rounded-2xl border border-border bg-surface px-4 py-3 text-left text-base font-semibold focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm text-text-secondary">
            Tu peux aussi demander : « décale ma révision de jeudi à vendredi 18h », « j’ai eu 14 en maths » ou « j’ai révisé 30 min d’histoire ». Je te demande toujours de valider avant de changer quoi que ce soit.
          </p>
        </Card>
      )}

      <ul className="space-y-4" aria-live="polite">
        {messages.map((m) => (
          <li key={m.id} className={m.role === 'user' ? 'flex justify-end' : ''}>
            <div className={`max-w-[92%] rounded-2xl px-4 py-3 text-base ${m.role === 'user' ? 'gradient-fun font-semibold text-bg' : 'border border-border bg-card'}`}>
              {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.text}</p> : <Markdown text={m.text} />}
              {m.actions.map((a) => (
                <div key={a.id} className="mt-3 rounded-xl border border-border bg-surface p-3">
                  {a.resolution.ok ? (
                    <>
                      <p className="font-semibold">{a.resolution.resolved.label}</p>
                      {a.status === 'pending' && (
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" onClick={() => void apply(m.id, a)}>✅ Valider</Button>
                          <Button size="sm" variant="secondary" onClick={() => patchAction(m.id, a.id, { status: 'cancelled' })}>❌ Annuler</Button>
                        </div>
                      )}
                      {a.status === 'done' && (
                        <p className="mt-2 flex flex-wrap items-center gap-3 text-success">
                          ✅ Fait
                          <Button size="sm" variant="ghost" onClick={() => void undoAction(m.id, a)}>↩️ Annuler ce changement</Button>
                        </p>
                      )}
                      {a.status === 'cancelled' && <p className="mt-2 text-text-secondary">Ignoré</p>}
                      {a.status === 'expired' && <p className="mt-2 text-text-secondary">⌛ Proposition périmée : redemande-la</p>}
                      {a.status === 'undone' && <p className="mt-2 text-text-secondary">↩️ Annulé</p>}
                      {a.error && <p className="mt-2 text-error" role="alert">{a.error}</p>}
                    </>
                  ) : (
                    <p className="text-warning">⚠️ Proposition impossible : {a.resolution.reason}</p>
                  )}
                </div>
              ))}
              {m.rejected > 0 && <p className="mt-2 text-sm text-text-secondary">{m.rejected} proposition(s) incompréhensible(s) ignorée(s).</p>}
            </div>
          </li>
        ))}
        {busy && <li className="text-text-secondary">⏳ Je réfléchis…</li>}
      </ul>

      {problem && <Alert tone="error">{problem}</Alert>}
      <div ref={endRef} />

      <form onSubmit={onSubmit} className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface p-3 md:bottom-0 md:left-64">
        <div className="mx-auto flex max-w-3xl gap-2">
          <label htmlFor="assistant-input" className="sr-only">Ta question</label>
          <input
            id="assistant-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Écris ici…"
            maxLength={500}
            autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border border-border bg-bg px-4 py-3 text-base focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <Button type="submit" disabled={busy || input.trim() === ''}>Envoyer</Button>
        </div>
      </form>
    </div>
  )
}
