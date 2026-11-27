import type { ComponentPropsWithoutRef } from 'react'

interface InputProps extends ComponentPropsWithoutRef<'input'> {
  label: string
  error?: string
  required?: boolean
}

export function Input({ label, error, required, id, className, ...props }: InputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="space-y-1">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-slate-300"
      >
        {label}{required ? ' <span class="text-red-500" aria-hidden="true">*</span>' : null}
        <span className="sr-only">{required ? ' requis' : ''}</span>
      </label>
      <input
        id={inputId}
        className={`block w-full rounded-md border border-slate-600 bg-slate-900 text-slate-100 placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none disabled:opacity-50 disabled:pointer-events-none ${error ? 'border-red-500' : ''} ${className}`}
        aria-invalid={error ? 'true' : 'false'}
        {...(error ? { 'aria-describedby': `${inputId}-error` } : {})}
        {...props}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-red-500" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
