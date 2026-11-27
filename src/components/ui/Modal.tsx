import type { ComponentPropsWithoutRef } from 'react'

interface ModalProps extends ComponentPropsWithoutRef<'div'> {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
}

export function Modal({ open, title, onClose, children, className = '' }: ModalProps) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`bg-card border border-border rounded-lg p-6 w-full max-w-lg ${className}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-text">{title}</h2>
          <button onClick={onClose} className="text-text-secondary hover:text-text" aria-label="Fermer">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
