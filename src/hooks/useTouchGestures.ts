import { useEffect } from 'react'

/** Petite vibration (ignorée si l'appareil ne la gère pas, ex. iPhone). */
export function haptic(ms = 12): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
  } catch {
    /* non supporté */
  }
}

export const MENU_EVENT = 'studytrack:menu'

const EDGE = 40 // zone de départ du geste, en px depuis le bord gauche
const MIN_DX = 70
const MAX_DY = 60

/** Vibration au toucher des boutons/liens ; glisser vers la droite depuis le bord gauche ouvre le menu, vers la gauche le ferme. */
export function useTouchGestures(): void {
  useEffect(() => {
    let start: { x: number; y: number } | null = null
    let menuOpen = false
    const onMenu = (e: Event) => {
      menuOpen = (e as CustomEvent<{ open: boolean }>).detail.open
    }

    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest('button, a, [role="button"], summary') : null
      if (el && !(el as HTMLButtonElement).disabled) haptic()
    }
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      start = t && (menuOpen || t.clientX <= EDGE) ? { x: t.clientX, y: t.clientY } : null
    }
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0]
      if (!start || !t) return
      const dx = t.clientX - start.x
      const dy = Math.abs(t.clientY - start.y)
      start = null
      if (dy > MAX_DY) return
      if (!menuOpen && dx >= MIN_DX) {
        haptic(8)
        window.dispatchEvent(new CustomEvent(MENU_EVENT, { detail: { open: true } }))
      } else if (menuOpen && dx <= -MIN_DX) {
        haptic(8)
        window.dispatchEvent(new CustomEvent(MENU_EVENT, { detail: { open: false } }))
      }
    }

    window.addEventListener(MENU_EVENT, onMenu)
    document.addEventListener('click', onClick)
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    return () => {
      window.removeEventListener(MENU_EVENT, onMenu)
      document.removeEventListener('click', onClick)
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchend', onEnd)
    }
  }, [])
}
