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
          className={cn('control-surface h-9 w-full rounded-md text-[14px] px-3 pr-8 appearance-none cursor-pointer focus:outline-none transition-colors border disabled:cursor-not-allowed', className)}
          id={selectId}
          aria-describedby={[ariaDescribedBy, descriptionId].filter(Boolean).join(' ') || undefined}
          {...props}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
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
