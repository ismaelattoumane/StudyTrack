import type { ComponentPropsWithoutRef } from 'react'
import { forwardRef } from 'react'

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', children, disabled, ...props }, ref) => {
    const base = 'inline-flex items-center justify-center rounded-xl font-semibold transition-all active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bg disabled:opacity-50 disabled:pointer-events-none'
    const variants = {
      primary: 'gradient-fun text-bg shadow-md hover:brightness-110 focus:ring-accent',
      secondary: 'bg-interactive text-text hover:bg-surface focus:ring-border',
      danger: 'bg-error text-bg hover:opacity-90 focus:ring-error',
      ghost: 'bg-transparent text-text-secondary hover:bg-interactive focus:ring-border',
    }
    const sizes = {
      sm: 'px-3.5 py-2 text-sm',
      md: 'px-5 py-2.5 text-base',
      lg: 'px-6 py-3 text-base',
    }
    return (
      <button ref={ref} className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} disabled={disabled} {...props}>
        {children}
      </button>
    )
  }
)
Button.displayName = 'Button'
