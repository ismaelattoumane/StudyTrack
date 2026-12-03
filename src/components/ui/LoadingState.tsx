import { Alert } from './Alert'

/** Affiché tant que les données ne sont pas chargées : des blocs qui pulsent (mieux qu'un écran vide) ; montre l'erreur de stockage s'il y en a une. */
export function LoadingState({ error }: { error: string | null }) {
  if (error) return <Alert tone="error">{error}</Alert>
  return (
    <div role="status" aria-label="Chargement" className="space-y-4">
      <div className="skeleton h-9 w-1/2" />
      <div className="skeleton h-32" />
      <div className="skeleton h-24" />
      <div className="skeleton h-24" />
    </div>
  )
}
