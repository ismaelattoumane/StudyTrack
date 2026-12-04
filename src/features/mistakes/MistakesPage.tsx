import { useState } from 'react'
import { Button, Card, EmptyState, LoadingState, Select } from '../../components/ui'
import { useStudy } from '../../hooks/useStudy'
import { CAUSE_LABELS, causeStats, dueMistakes, reviewMistake } from '../../services/mistakes'
import type { Mistake } from '../../types/study'
import { currentMoment } from '../planning/planningActions'
import { formatDate } from '../../utils/format'
import { MistakeFormModal } from './MistakeFormModal'

type Filter = 'open' | 'fixed' | 'all'

function Review({ queue, onDone }: { queue: Mistake[]; onDone: () => void }) {
  const { mutate } = useStudy()
  const [pos, setPos] = useState(0)
  const [shown, setShown] = useState(false)
  const [good, setGood] = useState(0)
  const m = queue[pos]
  if (!m) {
    return (
      <Card>
        <p className="text-center text-2xl font-bold">🎉 {good} / {queue.length} réussies</p>
        <div className="mt-4 flex justify-center"><Button onClick={onDone}>Terminer</Button></div>
      </Card>
    )
  }
  async function answer(correct: boolean) {
    if (!m) return
    await mutate((s) => ({ ...s, mistakes: s.mistakes.map((x) => (x.id === m.id ? reviewMistake(x, correct, currentMoment().date) : x)) }))
    if (correct) setGood((g) => g + 1)
    setShown(false)
    setPos((p) => p + 1)
  }
  return (
    <Card>
      <p className="text-center text-sm text-text-secondary">Erreur {pos + 1} / {queue.length} · {CAUSE_LABELS[m.cause]}</p>
      <p className="mt-3 text-center text-2xl font-bold">{m.what}</p>
      {shown ? (
        <>
          <p className="mt-4 rounded-xl border border-success/40 bg-success/10 p-3 text-center text-lg">{m.fix || 'Pas de correction notée.'}</p>
          <p className="mt-3 text-center text-sm text-text-secondary">Tu l’aurais réussie ?</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => void answer(false)}>🔁 Encore raté</Button>
            <Button onClick={() => void answer(true)}>✅ Réussi</Button>
          </div>
        </>
      ) : (
        <div className="mt-4 flex justify-center">
          <Button size="lg" onClick={() => setShown(true)}>👀 Voir la correction</Button>
        </div>
      )}
    </Card>
  )
}

export function MistakesPage() {
  const { data, study, mutate } = useStudy()
  const [adding, setAdding] = useState(false)
  const [reviewing, setReviewing] = useState<Mistake[] | null>(null)
  const [filter, setFilter] = useState<Filter>('open')
  const [subject, setSubject] = useState('')
  if (!data || !study) return <LoadingState error={null} />
  const today = currentMoment().date
  const name = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? '?'
  const due = dueMistakes(study.mistakes, today)
  const open = study.mistakes.filter((m) => m.status === 'open')
  const stats = causeStats(open)
  const list = study.mistakes.filter((m) => (filter === 'all' || m.status === filter) && (subject === '' || m.subjectId === subject))

  if (reviewing) return <div className="space-y-4"><h1 className="text-3xl font-bold">📓 Révision des erreurs</h1><Review queue={reviewing} onDone={() => setReviewing(null)} /></div>

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">📓 Carnet d’erreurs</h1>
        <Button onClick={() => setAdding(true)}>➕ Noter une erreur</Button>
      </div>

      <Card>
        <p className="text-text-secondary">Note ce que tu rates : l’appli te le fait revoir au bon moment (demain, puis 3, 7, 14, 30 jours) jusqu’à ce que ce soit acquis.</p>
        {due.length > 0 ? (
          <div className="mt-3">
            <Button size="lg" onClick={() => setReviewing(due)}>🔁 Revoir {due.length} erreur{due.length > 1 ? 's' : ''} aujourd’hui</Button>
          </div>
        ) : (
          <p className="mt-3 font-semibold text-success">✅ Rien à revoir aujourd’hui</p>
        )}
        {stats.length > 0 && (
          <p className="mt-3 text-sm text-text-secondary">
            Tes erreurs viennent surtout de : {stats.slice(0, 3).map((s) => `${CAUSE_LABELS[s.cause]} (${s.count})`).join(' · ')}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex gap-2" role="group" aria-label="Filtrer">
          {([['open', 'À revoir'], ['fixed', 'Acquises'], ['all', 'Toutes']] as const).map(([v, l]) => (
            <Button key={v} size="sm" variant={filter === v ? 'primary' : 'secondary'} onClick={() => setFilter(v)}>{l}</Button>
          ))}
        </div>
        <div className="min-w-40">
          <Select label="Matière" value={subject} onChange={(e) => setSubject(e.target.value)} options={[{ value: '', label: 'Toutes' }, ...data.subjects.filter((s) => !s.isArchived).map((s) => ({ value: s.id, label: s.name }))]} />
        </div>
      </div>

      {list.length === 0 ? (
        <Card><EmptyState title="Aucune erreur ici" description="Après un devoir, note ce qui a coincé : c’est le moyen le plus rapide de progresser." /></Card>
      ) : (
        <ul className="space-y-3">
          {list.map((m) => (
            <li key={m.id}>
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{m.what}</p>
                    {m.fix && <p className="mt-1 text-sm text-text-secondary">💡 {m.fix}</p>}
                    <p className="mt-1 text-xs text-text-secondary">
                      {name(m.subjectId)} · {CAUSE_LABELS[m.cause]} · {m.status === 'fixed' ? '✅ acquise' : `prochaine révision ${formatDate(m.due)} (boîte ${m.box}/5)`}
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" aria-label={`Supprimer l’erreur ${m.what}`} onClick={() => void mutate((s) => ({ ...s, mistakes: s.mistakes.filter((x) => x.id !== m.id) }))}>🗑️</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {adding && <MistakeFormModal onClose={() => setAdding(false)} />}
    </div>
  )
}
