import type { ComponentPropsWithoutRef } from 'react'

interface CardProps extends ComponentPropsWithoutRef<'div'> {
  children: React.ReactNode
  padded?: boolean
}

export function Card({ className, children, padded = true, ...props }: CardProps) {
  return (
    <div
      className={`bg-slate-800 border border-slate-600 rounded-lg ${padded ? 'p-6' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}
