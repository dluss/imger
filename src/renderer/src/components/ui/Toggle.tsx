import React from 'react'
import { cn } from '../../lib/utils'

interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
  description?: string
  className?: string
}

export const Toggle: React.FC<ToggleProps> = ({ checked, onChange, label, description, className }) => {
  return (
    <label className={cn('flex items-center justify-between gap-3 cursor-pointer', className)}>
      <div className="flex flex-col gap-0.5">
        {label && <span className="text-[14px] text-text">{label}</span>}
        {description && <span className="text-[12px] text-text-muted">{description}</span>}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative rounded-full transition-colors duration-150 flex-shrink-0 focus-visible:outline-none',
          checked ? 'bg-accent' : 'bg-surface-4'
        )}
        style={{ width: 36, height: 20 }}
      >
        <div
          className={cn(
            'absolute top-[3px] w-3.5 h-3.5 rounded-full shadow-sm transition-all duration-150',
            checked ? 'bg-[#111114]' : 'bg-white',
            checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
          )}
        />
      </button>
    </label>
  )
}
