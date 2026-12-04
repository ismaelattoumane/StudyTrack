import { useState } from 'react'
import { Alert, Button, Card } from '../../components/ui'
import { useAppData } from '../../hooks/useAppData'
import { disablePush, enablePush, pushEnabled, pushSupported } from '../../services/pushClient'
import { buildReminders } from '../../services/pushReminders'

/** Notifications même appli fermée : évaluations (la veille et le matin) et séances de révision (10 min avant). */
export function PushSection() {
  const { data } = useAppData()
  const [on, setOn] = useState(pushEnabled)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  async function toggle() {
    if (!data) return
    setBusy(true)
    setMessage(null)
    try {
      if (on) {
        await disablePush()
        setOn(false)
        setMessage({ tone: 'success', text: 'Notifications désactivées.' })
      } else {
        await enablePush(buildReminders({ subjects: data.subjects, chapters: data.chapters, exams: data.planner.exams, planItems: data.planner.planItems }, new Date()))
        setOn(true)
        setMessage({ tone: 'success', text: '✅ C’est activé : tu seras prévenu même appli fermée.' })
      }
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Erreur inconnue' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <h2 className="text-xl font-bold">🔔 Notifications</h2>
      <p className="mt-2 text-text-secondary">La veille et le matin d’une évaluation, et 10 minutes avant chaque séance de révision, même quand l’appli est fermée.</p>
      {!pushSupported() ? (
        <p className="mt-3 text-sm text-warning">Pas disponible ici. Sur iPhone : « Partager » puis « Sur l’écran d’accueil », et ouvre StudyTrack depuis cette icône.</p>
      ) : (
        <div className="mt-3">
          <Button onClick={() => void toggle()} disabled={busy || !data} variant={on ? 'secondary' : 'primary'}>
            {on ? '🔕 Désactiver' : '🔔 Activer les notifications'}
          </Button>
          <p className="mt-2 text-xs text-text-secondary">Demande la synchronisation activée (même serveur que l’assistant).</p>
        </div>
      )}
      {message && <div className="mt-3"><Alert tone={message.tone === 'error' ? 'error' : 'success'}>{message.text}</Alert></div>}
    </Card>
  )
}
