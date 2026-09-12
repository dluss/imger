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
  ariaLabel?: string
  showValue?: boolean
  unit?: string
  disabled?: boolean
  formatValue?: (value: number) => React.ReactNode
}

export const Slider: React.FC<SliderProps> = ({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  className,
  label,
  ariaLabel,
  showValue = true,
  unit = '',
  disabled = false,
  formatValue,
}) => {
  const range = max - min
  const percent = range > 0 ? Math.max(0, Math.min(100, ((value - min) / range) * 100)) : 0

  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      {(label || showValue) && (
        <div className="flex justify-between items-center">
          {label && <span className="text-[13px] text-text-muted">{label}</span>}
          {showValue && (
            <span className="control-value text-[12px] font-mono tabular-nums px-2.5 py-1 rounded-md">
              {formatValue ? formatValue(value) : `${value}${unit}`}
            </span>
          )}
        </div>
      )}
      <div className={cn('group/slider relative h-7 w-full flex items-center', disabled && 'opacity-45')}>
        <div className="slider-track absolute inset-x-0 h-1.5 rounded-full" />
        <div
          className="slider-fill absolute left-0 h-1.5 rounded-full"
          style={{ width: `${percent}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          disabled={disabled}
          className="absolute inset-0 h-7 w-full opacity-0 cursor-grab active:cursor-grabbing disabled:cursor-not-allowed"
          aria-label={ariaLabel ?? label}
        />
        <div
          className="slider-thumb absolute w-[18px] h-[18px] rounded-full pointer-events-none transition-transform group-hover/slider:scale-105"
          style={{ left: `calc(${percent}% - 9px)` }}
        />
      </div>
    </div>
  )
}
