import React from 'react'
import { cn } from '../../lib/utils'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  options: { value: string; label: string }[]
}

export const Select: React.FC<SelectProps> = ({ label, options, className, ...props }) => {
  return (
    <div className="flex flex-col gap-2">
      {label && <span className="text-[13px] text-text-muted">{label}</span>}
      <div className="relative">
        <select
          className={cn('h-9 w-full rounded-md text-text text-[14px] px-3 pr-8 appearance-none cursor-pointer focus:outline-none transition-colors border', className)}
          style={{
            background: 'rgba(20, 25, 38, 0.75)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderColor: 'rgba(255,255,255,0.12)',
            colorScheme: 'dark',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.22)')}
          onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)')}
          onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(124,108,246,0.6)')}
          onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)')}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} style={{ background: '#0e1118', color: '#EAECF0' }}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>
    </div>
  )
}
