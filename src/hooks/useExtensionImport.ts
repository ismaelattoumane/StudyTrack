import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { parseIncoming, pushIncoming } from '../services/importInbox'

/**
 * Reçoit les fichiers envoyés par l'extension Pronote (message de la même page), les met en attente
 * puis ouvre les Réglages où l'aperçu d'import s'affiche. Rien n'est ajouté sans validation de l'élève.
 */
export function useExtensionImport(): void {
  const navigate = useNavigate()
  useEffect(() => {
    const seen = new Set<string>()
    const onMessage = (e: MessageEvent) => {
      if (e.source !== window || e.origin !== window.location.origin) return
      const files = parseIncoming(e.data)
      if (files.length === 0) return
      const id = (e.data as { id?: unknown }).id
      window.postMessage({ type: 'studytrack-import-ack', id }, window.location.origin)
      if (typeof id === 'string') {
        if (seen.has(id)) return
        seen.add(id)
      }
      pushIncoming(files)
      navigate('/settings')
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [navigate])
}
