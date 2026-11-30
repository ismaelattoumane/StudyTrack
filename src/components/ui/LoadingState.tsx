import { Alert } from './Alert'

/** Affiché tant que les données ne sont pas chargées ; montre l'erreur de stockage s'il y en a une. */
export function LoadingState({ error }: { error: string | null }) {
  if (error) return <Alert tone="error">{error}</Alert>
  return <p className="text-text-secondary" role="status">Chargement…</p>
}
