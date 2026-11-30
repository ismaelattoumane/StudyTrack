import { useEffect, useRef, useState } from 'react'
import { Button, Card } from '../../components/ui'

const PRESETS = [25, 45, 60]

function clock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

interface Props {
  /** Appelé à la fin (ou à l'arrêt) avec les minutes réellement travaillées (arrondies, au moins 1). */
  onFinished: (minutes: number) => void
}

/** Minuteur de révision. Il s'appuie sur l'horloge (pas sur un compteur) pour rester juste si l'onglet est en arrière-plan. */
export function RevisionTimer({ onFinished }: Props) {
  const [minutes, setMinutes] = useState(45)
  const [endAt, setEndAt] = useState<number | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [remaining, setRemaining] = useState(45 * 60)
  const finishedRef = useRef(onFinished)

  useEffect(() => {
    finishedRef.current = onFinished
  })

  useEffect(() => {
    if (endAt === null || startedAt === null) return
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.round((endAt - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        window.clearInterval(id)
        const worked = Math.max(1, Math.round((Date.now() - startedAt) / 60000))
        setEndAt(null)
        setStartedAt(null)
        finishedRef.current(worked)
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [endAt, startedAt])

  function start() {
    const now = Date.now()
    setStartedAt(now)
    setEndAt(now + minutes * 60_000)
    setRemaining(minutes * 60)
  }

  function stop() {
    if (startedAt === null) return
    const worked = Math.max(1, Math.round((Date.now() - startedAt) / 60000))
    setEndAt(null)
    setStartedAt(null)
    setRemaining(minutes * 60)
    finishedRef.current(worked)
  }

  const running = endAt !== null
  return (
    <Card>
      <h2 className="font-medium">Minuteur</h2>
      <p className="mt-3 text-4xl font-semibold tabular-nums" role="timer" aria-live="off">{clock(running ? remaining : minutes * 60)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <Button
            key={p}
            size="sm"
            variant={minutes === p ? 'primary' : 'secondary'}
            disabled={running}
            onClick={() => {
              setMinutes(p)
              setRemaining(p * 60)
            }}
          >
            {p} min
          </Button>
        ))}
        {running ? <Button variant="danger" onClick={stop}>Arrêter et enregistrer</Button> : <Button onClick={start}>Démarrer</Button>}
      </div>
      <p className="mt-2 text-xs text-text-secondary">À la fin, la séance est préremplie : choisissez la matière et enregistrez.</p>
    </Card>
  )
}
