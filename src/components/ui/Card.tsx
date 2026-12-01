import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { subjectCardStyle } from '../../utils/colors'

interface CardProps extends ComponentPropsWithoutRef<'div'> {
  children: ReactNode
  padded?: boolean
  /** Couleur de matière : bande épaisse à gauche et fond teinté. */
  accent?: string
}

export function Card({ className = '', children, padded = true, accent, style, ...props }: CardProps) {
  return (
    <div
      className={`bg-card border border-border rounded-2xl shadow-sm ${padded ? 'p-4 sm:p-6' : ''} ${className}`}
      style={accent ? { ...subjectCardStyle(accent), ...style } : style}
      {...props}
    >
      {children}
    </div>
  )
}
