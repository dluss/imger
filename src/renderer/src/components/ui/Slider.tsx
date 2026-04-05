import React from 'react'
import { cn } from '../../lib/utils'

interface SliderProps {
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
  className?: string
  label?: string
  showValue?: boolean
  unit?: string
}

export const Slider: React.FC<SliderProps> = ({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  className,
  label,
  showValue = true,
  unit = '',
}) => {
  const percent = ((value - min) / (max - min)) * 100

  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      {(label || showValue) && (
        <div className="flex justify-between items-center">
          {label && <span className="text-[13px] text-text-muted">{label}</span>}
          {showValue && (
            <span className="text-[12px] font-mono text-text tabular-nums px-2.5 py-1 rounded" style={{ background: 'rgba(20,25,38,0.75)', border: '1px solid rgba(255,255,255,0.12)' }}>
              {value}{unit}
            </span>
          )}
        </div>
      )}
      <div className="relative h-6 w-full flex items-center">
        <div className="absolute inset-x-0 h-1 rounded-full bg-surface-4" />
        <div
          className="absolute left-0 h-1 rounded-full bg-accent"
          style={{ width: `${percent}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 h-6 w-full opacity-0 cursor-grab active:cursor-grabbing"
          aria-label={label}
        />
        <div
          className="absolute w-4 h-4 bg-white rounded-full shadow-sm pointer-events-none border border-surface-5 transition-transform"
          style={{ left: `calc(${percent}% - 8px)` }}
        />
      </div>
    </div>
  )
}
