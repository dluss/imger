import React, { useId } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  description?: React.ReactNode
  options: { value: string; label: string }[]
}

export const Select: React.FC<SelectProps> = ({ label, description, options, className, id, 'aria-describedby': ariaDescribedBy, ...props }) => {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const descriptionId = description ? `${selectId}-description` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label htmlFor={selectId} className="text-[13px] text-text-muted">{label}</label>}
      <div className="relative">
        <select
          className={cn('h-9 w-full rounded-md text-text text-[14px] px-3 pr-8 appearance-none cursor-pointer focus:outline-none transition-colors border', className)}
          id={selectId}
          aria-describedby={[ariaDescribedBy, descriptionId].filter(Boolean).join(' ') || undefined}
          style={{
            background: 'rgba(20, 20, 23, 0.76)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            borderColor: 'rgba(255,255,255,0.12)',
            colorScheme: 'dark',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.22)')}
          onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)')}
          onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(236,236,233,0.58)')}
          onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)')}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value} style={{ background: '#101012', color: '#ECECE9' }}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" size={13} strokeWidth={1.7} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
      </div>
      {description && <p id={descriptionId} className="text-[11px] leading-[1.45] text-text-subtle">{description}</p>}
    </div>
  )
}
