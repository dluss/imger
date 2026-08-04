import React from 'react'
import { cn } from '../../lib/utils'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...props
}) => {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors duration-100 focus-visible:outline-none disabled:opacity-40 disabled:cursor-not-allowed select-none',
        {
          'bg-accent hover:bg-accent-hover text-[#111114]': variant === 'primary',
          'bg-surface-3 hover:bg-surface-4 text-text border border-border/14': variant === 'secondary',
          'hover:bg-surface-2 text-text-muted hover:text-text': variant === 'ghost',
          'bg-danger/10 hover:bg-danger/15 text-danger border border-danger/20': variant === 'danger',
        },
        {
          'h-7 px-2.5 text-[12px]': size === 'sm',
          'h-8 px-3.5 text-[13px]': size === 'md',
          'h-10 px-5 text-[14px]': size === 'lg',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
