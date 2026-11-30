import type { ReactNode } from 'react'

interface AlertProps {
  tone?: 'error' | 'success' | 'warning' | 'info'
  children: ReactNode
  className?: string
}

const tones = {
  error: 'border-error/40 bg-error/10 text-error',
  success: 'border-success/40 bg-success/10 text-success',
  warning: 'border-warning/40 bg-warning/10 text-warning',
  info: 'border-accent/40 bg-accent/10 text-accent',
}

const prefixes = { error: 'Erreur : ', success: 'Succès : ', warning: 'Attention : ', info: '' }

export function Alert({ tone = 'info', children, className = '' }: AlertProps) {
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-4 py-3 text-sm ${tones[tone]} ${className}`}>
      {/* Le préfixe évite de ne transmettre l'information que par la couleur. */}
      <span className="font-semibold">{prefixes[tone]}</span>
      {children}
    </div>
  )
}
