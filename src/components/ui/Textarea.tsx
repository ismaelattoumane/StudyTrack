import { useId, type ComponentPropsWithoutRef } from 'react'

interface TextareaProps extends ComponentPropsWithoutRef<'textarea'> {
  label: string
  error?: string
}

export function Textarea({ label, error, id, className = '', ...props }: TextareaProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  return (
    <div className="space-y-1">
      <label htmlFor={fieldId} className="block text-sm font-medium text-text-secondary">
        {label}
      </label>
      <textarea
        id={fieldId}
        rows={3}
        className={`block w-full rounded-md border border-border bg-bg text-text placeholder-text-secondary focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none ${error ? 'border-error' : ''} ${className}`}
        aria-invalid={error ? 'true' : 'false'}
        {...(error ? { 'aria-describedby': `${fieldId}-error` } : {})}
        {...props}
      />
      {error && (
        <p id={`${fieldId}-error`} className="text-sm text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
