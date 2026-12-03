import { useRef, useState, type ReactNode } from 'react'
import { haptic } from '../../hooks/useTouchGestures'

const THRESHOLD = 90

/** Ligne qu'on glisse vers la droite pour la valider (✅). Le bouton reste disponible pour le clavier. */
export function SwipeRow({ onDone, children, label = 'Valider' }: { onDone: () => void; children: ReactNode; label?: string }) {
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<{ x: number; y: number; locked: boolean } | null>(null)
  return (
    <div className="relative overflow-hidden rounded-xl">
      <div className="absolute inset-0 flex items-center bg-success pl-4 text-lg font-bold text-bg" aria-hidden="true">✅ {label}</div>
      <div
        className="relative bg-card"
        style={{ transform: `translateX(${dx}px)`, transition: dragging ? 'none' : 'transform 0.2s' }}
        onTouchStart={(e) => {
          const t = e.touches[0]
          if (t && t.clientX > 40) {
            start.current = { x: t.clientX, y: t.clientY, locked: false }
            setDragging(true)
          }
        }}
        onTouchMove={(e) => {
          const s = start.current
          const t = e.touches[0]
          if (!s || !t) return
          const ddx = t.clientX - s.x
          if (!s.locked && Math.abs(t.clientY - s.y) > 12 && Math.abs(t.clientY - s.y) > Math.abs(ddx)) {
            start.current = null
            setDragging(false)
            setDx(0)
            return
          }
          s.locked = true
          setDx(Math.max(0, Math.min(ddx, 160)))
        }}
        onTouchEnd={() => {
          const fired = dx >= THRESHOLD
          start.current = null
          setDragging(false)
          setDx(0)
          if (fired) {
            haptic(20)
            onDone()
          }
        }}
      >
        {children}
      </div>
    </div>
  )
}
