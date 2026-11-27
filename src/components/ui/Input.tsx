import type { ComponentPropsWithoutRef } from 'react'

interface InputProps extends ComponentPropsWithoutRef<'input'> {
  label: string
  error?: string
  required?: boolean
}

export function Input({ label, error, required, id, className = '', ...props }: InputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-text-secondary">
        {label}{required ? <span className="text-error" aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={inputId}
        className={`block w-full rounded-md border border-border bg-bg text-text placeholder-text-secondary focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none disabled:opacity-50 ${error ? 'border-error' : ''} ${className}`}
        aria-invalid={error ? 'true' : 'false'}
        {...(error ? { 'aria-describedby': `${inputId}-error` } : {})}
        {...props}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
