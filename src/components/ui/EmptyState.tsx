import type { ComponentPropsWithoutRef } from 'react'

interface EmptyStateProps extends ComponentPropsWithoutRef<'div'> {
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({ title, description, actionLabel, onAction, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center py-12 text-center ${className}`}>
      <h2 className="text-lg font-medium text-text">{title}</h2>
      {description && <p className="mt-2 text-sm text-text-secondary">{description}</p>}
      {actionLabel && onAction && (
        <button onClick={onAction} className="mt-6 inline-flex items-center rounded-md border border-accent bg-accent px-4 py-2 text-xs font-semibold text-bg hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-accent">
          {actionLabel}
        </button>
      )}
    </div>
  )
}
