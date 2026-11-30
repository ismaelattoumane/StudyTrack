import type { ComponentPropsWithoutRef } from 'react'

interface CardProps extends ComponentPropsWithoutRef<'div'> {
  children: React.ReactNode
  padded?: boolean
}

export function Card({ className = '', children, padded = true, ...props }: CardProps) {
  return (
    <div className={`bg-card border border-border rounded-lg ${padded ? 'p-4 sm:p-6' : ''} ${className}`} {...props}>
      {children}
    </div>
  )
}
