import type { ComponentPropsWithoutRef } from 'react'

interface SelectProps extends ComponentPropsWithoutRef<'select'> {
  label: string
  options: { value: string; label: string }[]
  error?: string
}

export function Select({ label, options, error, id, className = '', ...props }: SelectProps) {
  const selectId = id || label.toLowerCase().replace(/\s+/g, '-')
  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block text-sm font-medium text-text-secondary">
        {label}
      </label>
      <select
        id={selectId}
        className={`block w-full rounded-md border border-border bg-bg text-text focus:border-accent focus:ring-1 focus:ring-accent focus:outline-none ${error ? 'border-error' : ''} ${className}`}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="text-sm text-error" role="alert">{error}</p>}
    </div>
  )
}
