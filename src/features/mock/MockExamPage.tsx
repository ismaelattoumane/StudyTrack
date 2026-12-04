import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Card, EmptyState, Input, LoadingState, Select } from '../../components/ui'
import { useStudy } from '../../hooks/useStudy'
import { formatClock, mockOn20, mockSummary, PRESETS_MIN, remainingSeconds, validateMockScore, type RunningMock } from '../../services/mockExam'
import { currentMoment } from '../planning/planningActions'
import { parseNumber } from '../../utils/forms'
import { formatDate, formatNote } from '../../utils/format'

const KEY = 'studytrack.mock.running'

function loadRunning(): RunningMock | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!v || typeof v !== 'object') return null
    const r = v as Partial<RunningMock>
    return typeof r.subjectId === 'string' && typeof r.title === 'string' && typeof r.durationMin === 'number' && typeof r.startedAt === 'number' ? (r as RunningMock) : null
  } catch {
    return null
  }
}

function saveRunning(r: RunningMock | null): void {
  try {
    if (r) localStorage.setItem(KEY, JSON.stringify(r))
    else localStorage.removeItem(KEY)
  } catch {
    /* stockage indisponible : le chrono continue pour cette session */
  }
}

/** Garde l'écran allumé pendant l'épreuve (si le navigateur le permet). */
function useWakeLock(active: boolean) {
  const lock = useRef<{ release: () => Promise<void> } | null>(null)
  useEffect(() => {
    if (!active) return
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    nav.wakeLock?.request('screen').then((l) => { lock.current = l }).catch(() => undefined)
    return () => {
      void lock.current?.release().catch(() => undefined)
      lock.current = null
    }
  }, [active])
}

export function MockExamPage() {
  const { data, study, mutate } = useStudy()
  const [running, setRunning] = useState<RunningMock | null>(loadRunning)
  const [finished, setFinished] = useState<RunningMock | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [subjectId, setSubjectId] = useState('')
  const [title, setTitle] = useState('')
  const [duration, setDuration] = useState('55')
  const [score, setScore] = useState('')
  const [max, setMax] = useState('20')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useWakeLock(running !== null)
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [running])

  if (!data || !study) return <LoadingState error={null} />
  const subjects = data.subjects.filter((s) => !s.isArchived)
  const name = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? '?'
  const sid = subjectId || subjects[0]?.id || ''

  function start() {
    const minutes = parseNumber(duration)
    if (!sid) return setError('Ajoute d’abord une matière')
    if (minutes === null || minutes < 1 || minutes > 600) return setError('Durée entre 1 et 600 minutes')
    setError(null)
    const run: RunningMock = { subjectId: sid, title: title.trim() || `Examen blanc ${name(sid)}`, durationMin: Math.round(minutes), startedAt: Date.now() }
    saveRunning(run)
    setNow(Date.now())
    setRunning(run)
  }

  function stop() {
    if (!running) return
    saveRunning(null)
    setFinished(running)
    setRunning(null)
  }

  function cancel() {
    saveRunning(null)
    setRunning(null)
    setFinished(null)
  }

  async function saveResult() {
    if (!finished) return
    const s = parseNumber(score)
    const m = parseNumber(max)
    const problem = validateMockScore(s, m)
    if (problem) return setError(problem)
    setError(null)
    const err = await mutate((st) => ({
      ...st,
      mocks: [
        { id: crypto.randomUUID(), subjectId: finished.subjectId, title: finished.title, date: currentMoment().date, durationMin: finished.durationMin, score: s, max: m as number, note: note.trim() || null },
        ...st.mocks,
      ],
    }))
    if (err) return setError(err)
    setFinished(null)
    setScore('')
    setNote('')
  }

  // ----- épreuve en cours -----
  if (running) {
    const left = remainingSeconds(running, now)
    const over = left < 0
    const ratio = Math.max(0, Math.min(1, left / (running.durationMin * 60)))
    return (
      <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 bg-bg p-6 text-center">
        <p className="text-lg font-semibold text-text-secondary">{name(running.subjectId)} · {running.title}</p>
        <p role="timer" aria-live="off" className={`text-7xl font-extrabold tabular-nums ${over ? 'text-error' : left < 300 ? 'text-warning' : 'text-text'}`}>
          {formatClock(left)}
        </p>
        <div className="h-3 w-full max-w-sm overflow-hidden rounded-full bg-interactive" aria-hidden="true">
          <div className="gradient-fun h-full" style={{ width: `${ratio * 100}%` }} />
        </div>
        <p className="text-text-secondary">{over ? 'Temps dépassé : termine ta phrase !' : left < 300 ? '⚠️ Plus que 5 minutes' : 'Concentre-toi, pas de téléphone 📵'}</p>
        <div className="flex gap-3">
          <Button size="lg" onClick={stop}>🏁 J’ai fini</Button>
          <Button size="lg" variant="ghost" onClick={cancel}>Abandonner</Button>
        </div>
      </div>
    )
  }

  const mocks = study.mocks
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">⏱️ Examen blanc</h1>

      {finished ? (
        <Card>
          <h2 className="text-xl font-bold">🏁 Terminé ! Ta note ?</h2>
          <p className="mt-1 text-sm text-text-secondary">{name(finished.subjectId)} · {finished.title}. Auto-corrige-toi avec le corrigé, honnêtement.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Input label="Note" inputMode="decimal" value={score} onChange={(e) => setScore(e.target.value)} placeholder="ex. 13,5" />
            <Input label="Sur" inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
          </div>
          <div className="mt-3">
            <Input label="Ce qui a coincé (facultatif)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="ex. manque de temps sur l’exercice 3" />
          </div>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
          <div className="mt-4 flex gap-3">
            <Button onClick={() => void saveResult()}>Enregistrer</Button>
            <Button variant="ghost" onClick={cancel}>Ne pas enregistrer</Button>
          </div>
        </Card>
      ) : (
        <Card>
          <p className="text-text-secondary">Entraîne-toi en conditions réelles : un chrono, pas de pause. Le résultat est gardé à part et ne change pas ta moyenne.</p>
          <div className="mt-4 space-y-3">
            <Select label="Matière" value={sid} onChange={(e) => setSubjectId(e.target.value)} options={subjects.map((s) => ({ value: s.id, label: s.name }))} />
            <Input label="Titre (facultatif)" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. Sujet de 2023, suites" />
            <div>
              <p className="mb-1 text-sm font-medium text-text-secondary">Durée</p>
              <div className="flex flex-wrap gap-2">
                {PRESETS_MIN.map((p) => (
                  <Button key={p} size="sm" variant={duration === String(p) ? 'primary' : 'secondary'} onClick={() => setDuration(String(p))}>
                    {p >= 60 ? `${Math.floor(p / 60)} h${p % 60 ? ` ${p % 60}` : ''}` : `${p} min`}
                  </Button>
                ))}
              </div>
              <div className="mt-2 max-w-40">
                <Input label="Autre (min)" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>
            </div>
          </div>
          {error && <div className="mt-3"><Alert tone="error">{error}</Alert></div>}
          <div className="mt-4">
            <Button size="lg" onClick={start} disabled={subjects.length === 0}>▶️ Lancer le chrono</Button>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-xl font-bold">Mes examens blancs</h2>
        {mocks.length === 0 ? (
          <Card><EmptyState title="Aucun examen blanc pour l’instant" description="Lance ton premier chrono ci-dessus." /></Card>
        ) : (
          <>
            {[...new Set(mocks.map((m) => m.subjectId))].map((id) => {
              const s = mockSummary(mocks, data.evaluations, id)
              if (s.count === 0) return null
              return (
                <Card key={id}>
                  <p className="font-bold">{name(id)}</p>
                  <p className="text-sm text-text-secondary">
                    {s.count} blanc(s) · moyenne <strong className="text-text">{formatNote(s.mockAverage)}</strong>
                    {s.realAverage !== null && <> · vraie moyenne <strong className="text-text">{formatNote(s.realAverage)}</strong></>}
                    {s.gap !== null && <> · <span className={s.gap >= 0 ? 'text-success' : 'text-warning'}>{s.gap >= 0 ? '+' : ''}{formatNote(s.gap)} en blanc</span></>}
                  </p>
                </Card>
              )
            })}
            <ul className="space-y-2">
              {mocks.map((m) => (
                <li key={m.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                  <span>
                    <span className="font-semibold">{m.title}</span>
                    <span className="block text-xs text-text-secondary">{name(m.subjectId)} · {formatDate(m.date)} · {m.durationMin} min{m.note ? ` · ${m.note}` : ''}</span>
                  </span>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <strong>{m.score === null ? '—' : `${formatNote(mockOn20(m))}/20`}</strong>
                    <Button size="sm" variant="ghost" aria-label={`Supprimer ${m.title}`} onClick={() => void mutate((st) => ({ ...st, mocks: st.mocks.filter((x) => x.id !== m.id) }))}>🗑️</Button>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
