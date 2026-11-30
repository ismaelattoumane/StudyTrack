import { useId, type ComponentPropsWithoutRef } from 'react'

interface InputProps extends ComponentPropsWithoutRef<'input'> {
  label: string
  error?: string
  hint?: string
}

export function Input({ label, error, hint, required, id, className = '', ...props }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = [error ? `${inputId}-error` : '', hint ? `${inputId}-hint` : ''].filter(Boolean).join(' ')
  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-text-secondary">
        {label}
        {required ? <span className="text-error" aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={inputId}
        className={`block w-full rounded-md border border-border bg-bg text-text placeholder-text-secondary focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none disabled:opacity-50 ${error ? 'border-error' : ''} ${className}`}
        aria-invalid={error ? 'true' : 'false'}
        aria-required={required ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-xs text-text-secondary">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
