import { useEffect, useState } from 'react'
import { Button, Card } from '../../components/ui'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Installer StudyTrack comme une vraie appli (icône sur l'écran d'accueil, ouverture hors ligne). */
export function InstallSection() {
  const [event, setEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(() => typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches)
  const [isApple] = useState(() => /iphone|ipad|ipod/i.test(navigator.userAgent))

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setEvent(e as InstallPromptEvent)
    }
    const onInstalled = () => {
      setEvent(null)
      setInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  return (
    <Card>
      <h2 className="text-xl font-bold">📱 Installer l’appli</h2>
      {installed ? (
        <p className="mt-2">✅ StudyTrack est déjà installée sur cet appareil.</p>
      ) : event ? (
        <>
          <p className="mt-2 text-text-secondary">Une icône sur ton écran d’accueil, et l’appli s’ouvre même sans connexion.</p>
          <div className="mt-3">
            <Button onClick={() => void event.prompt().then(() => setEvent(null))}>Installer</Button>
          </div>
        </>
      ) : isApple ? (
        <p className="mt-2 text-text-secondary">Sur iPhone / iPad : touche <strong>Partager</strong> (carré avec une flèche), puis <strong>Sur l’écran d’accueil</strong>.</p>
      ) : (
        <p className="mt-2 text-text-secondary">Dans ton navigateur, ouvre le menu et choisis <strong>Installer l’application</strong> (ou « Ajouter à l’écran d’accueil »). Disponible une fois l’appli publiée en ligne.</p>
      )}
    </Card>
  )
}
