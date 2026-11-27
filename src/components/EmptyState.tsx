import type { ComponentPropsWithoutRef } from 'react'

interface EmptyStateProps extends ComponentPropsWithoutRef<'div'> {
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  icon?: React.ReactNode
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon: Icon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-12 text-center ${className}`}
    >
      {Icon && <div className="mb-4 text-slate-500">{<Icon />}</div>}
      <h2 className="text-lg font-medium text-slate-100">{title}</h2>
      {description && (
        <p className="mt-2 text-sm text-slate-400">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-6 inline-flex items-center rounded-md border border-blue-500 bg-blue-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
