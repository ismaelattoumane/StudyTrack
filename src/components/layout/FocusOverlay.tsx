import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '../ui'
import { useAppData } from '../../hooks/useAppData'
import { storage } from '../../services/storageFactory'
import { clearFocus, clock, getFocus, remainingSeconds, subscribeFocus, workedMinutes } from '../../services/focus'
import { FocusAmbience } from './FocusAmbience'
import { currentMoment, setItemStatus } from '../../features/planning/planningActions'

/** Plein écran pendant une séance : gros minuteur, à la fin la révision est enregistrée et la séance cochée « faite ». */
export function FocusOverlay() {
  const focus = useSyncExternalStore(subscribeFocus, getFocus, getFocus)
  const { run } = useAppData()
  const [now, setNow] = useState(() => Date.now())
  const [saved, setSaved] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const autoFinished = useRef(false)

  const finishRef = useRef<() => Promise<void>>(async () => {})

  useEffect(() => {
    if (!focus) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (remainingSeconds(focus, t) === 0 && !autoFinished.current) {
        autoFinished.current = true
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification('⏰ Séance terminée', { body: focus.label })
        } catch {
          // notification refusée : sans importance
        }
        void finishRef.current()
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [focus])

  const left = focus ? remainingSeconds(focus, now) : 0

  async function finish() {
    if (!focus || busy) return
    const f = focus
    const minutes = workedMinutes(f, Date.now())
    setBusy(true)
    setError(null)
    const err = await run(async () => {
      await storage.createRevisionSession({ subjectId: f.subjectId, chapterId: f.chapterId, date: currentMoment().date, duration: minutes, comment: null, masteryBefore: null, masteryAfter: null })
      if (f.itemId) {
        const p = await storage.getPlanner()
        if (p) await storage.savePlanner(setItemStatus(p, [f.itemId], 'done'))
      }
    })
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    clearFocus()
    autoFinished.current = false
    setSaved(minutes)
  }

  useEffect(() => {
    finishRef.current = finish
  })

  if (saved !== null) {
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-bg p-6 text-center" role="dialog" aria-modal="true" aria-label="Séance terminée">
        <p className="text-6xl">🎉</p>
        <p className="text-3xl font-bold">Bravo ! {saved} min de révision enregistrées</p>
        <Button size="md" onClick={() => setSaved(null)}>Fermer</Button>
      </div>
    )
  }
  if (!focus) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-8 p-6 text-center text-white"
      style={{ backgroundColor: '#070b16', backgroundImage: `radial-gradient(60rem 40rem at 50% 40%, ${focus.color}40, transparent 70%)` }}
      role="dialog"
      aria-modal="true"
      aria-label="Séance de révision en cours"
    >
      <p className="text-base font-medium opacity-50">{focus.label}</p>
      <p className="text-[clamp(5rem,22vw,14rem)] leading-none font-extralight tabular-nums" role="timer" aria-live="off">{clock(left)}</p>
      <p className="text-sm opacity-30">Séance de {focus.plannedMinutes} min</p>
      {error && <p className="rounded-xl bg-black/50 px-4 py-2 text-error" role="alert">{error}</p>}
      <div className="flex flex-wrap justify-center gap-3 opacity-50 transition-opacity focus-within:opacity-100 hover:opacity-100">
        <Button size="md" onClick={() => void finish()} disabled={busy}>✅ Terminé</Button>
        <Button size="md" variant="secondary" disabled={busy} onClick={() => { autoFinished.current = false; clearFocus() }}>✖ Abandonner</Button>
      </div>
      <FocusAmbience />
    </div>
  )
}
