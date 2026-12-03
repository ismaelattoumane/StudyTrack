import { useEffect, useState } from 'react'

type Status = 'offline' | 'online' | null

/**
 * Bandeau de connexion : rouge tant qu'on est hors ligne, vert 3 secondes au retour du réseau.
 * (Reprise de la branche online-check, en composant React : l'ancienne version cherchait un élément absent de la page.)
 */
export function ConnectionToast() {
  const [status, setStatus] = useState<Status>(() => (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : null))

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onOffline = () => {
      clearTimeout(timer)
      setStatus('offline')
    }
    const onOnline = () => {
      clearTimeout(timer)
      setStatus('online')
      timer = setTimeout(() => setStatus(null), 3000)
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [])

  const shown = status !== null
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-[60] mx-auto w-fit max-w-[calc(100vw-2rem)] rounded-2xl px-5 py-3 text-center text-base font-semibold text-white transition-all duration-300 motion-reduce:transition-none md:inset-x-auto md:right-6 md:bottom-6 md:mx-0 ${
        status === 'offline' ? 'bg-[#ef4444] shadow-[0_10px_38px_#ef44444d]' : 'bg-[#22c55e] shadow-[0_10px_38px_#22c55e4d]'
      } ${shown ? 'translate-y-0 opacity-100' : 'invisible translate-y-6 opacity-0'}`}
    >
      {status === 'offline' ? '📡 Hors ligne : données gardées sur l’appareil' : status === 'online' ? '✅ De retour en ligne' : ''}
    </div>
  )
}
