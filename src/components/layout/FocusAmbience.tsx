import { useEffect, useState } from 'react'
import { ambientPlaying, resumeAmbient, setAmbientVolume, startAmbient, stopAmbient } from '../../services/ambient'

const KEY = 'studytrack.focus.music'

function readMusic(): { on: boolean; volume: number } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { on?: boolean; volume?: number }
    return { on: v.on !== false, volume: typeof v.volume === 'number' ? Math.max(0, Math.min(1, v.volume)) : 0.5 }
  } catch {
    return { on: true, volume: 0.5 }
  }
}

/** Pendant une séance : plein écran, écran allumé et fond sonore discret. Tout s'arrête quand la séance se ferme. */
export function FocusAmbience() {
  const [music, setMusic] = useState(readMusic)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(music)) } catch { /* sans importance */ }
  }, [music])

  // Plein écran + écran allumé
  useEffect(() => {
    const el = document.documentElement
    if (!document.fullscreenElement) void el.requestFullscreen?.().catch(() => undefined)
    let lock: WakeLockSentinel | null = null
    const getLock = () => {
      if (document.visibilityState === 'visible') void navigator.wakeLock?.request('screen').then((l) => { lock = l }).catch(() => undefined)
    }
    getLock()
    document.addEventListener('visibilitychange', getLock)
    return () => {
      document.removeEventListener('visibilitychange', getLock)
      void lock?.release().catch(() => undefined)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined)
    }
  }, [])

  // Musique
  useEffect(() => {
    if (!music.on) {
      stopAmbient()
      return
    }
    const ok = startAmbient(music.volume)
    const check = window.setTimeout(() => setBlocked(!ok || !ambientPlaying()), 400)
    const unlock = () => {
      resumeAmbient()
      // Le plein écran peut aussi avoir besoin d'un geste
      if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined)
      window.setTimeout(() => setBlocked(!ambientPlaying()), 200)
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => {
      window.clearTimeout(check)
      window.removeEventListener('pointerdown', unlock)
    }
  }, [music.on, music.volume])

  useEffect(() => () => stopAmbient(), [])
  useEffect(() => setAmbientVolume(music.volume), [music.volume])

  return (
    <div className="absolute right-3 bottom-3 flex items-center gap-2 text-xs opacity-40 transition-opacity focus-within:opacity-100 hover:opacity-100" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
      {music.on && blocked && <span>Touche l’écran pour le son</span>}
      {music.on && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={music.volume}
          onChange={(e) => setMusic((m) => ({ ...m, volume: Number(e.target.value) }))}
          aria-label="Volume du fond sonore"
          className="w-20"
        />
      )}
      <button
        type="button"
        onClick={() => setMusic((m) => ({ ...m, on: !m.on }))}
        aria-pressed={music.on}
        aria-label={music.on ? 'Couper le fond sonore' : 'Activer le fond sonore'}
        className="min-h-11 min-w-11 rounded-full text-lg focus:ring-2 focus:ring-white/60 focus:outline-none"
      >
        {music.on ? '🎧' : '🔇'}
      </button>
    </div>
  )
}
