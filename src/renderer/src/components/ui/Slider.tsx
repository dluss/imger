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
            <span className="text-[12px] font-mono text-text tabular-nums px-2.5 py-1 rounded" style={{ background: 'rgba(20,20,23,0.76)', border: '1px solid rgba(255,255,255,0.12)' }}>
              {formatValue ? formatValue(value) : `${value}${unit}`}
            </span>
          )}
        </div>
      )}
      <div className={cn('group/slider relative h-7 w-full flex items-center', disabled && 'opacity-45')}>
        <div className="absolute inset-x-0 h-1.5 rounded-full bg-white/8 shadow-[inset_0_1px_2px_rgba(0,0,0,.5)]" />
        <div
          className="absolute left-0 h-1.5 rounded-full bg-gradient-to-r from-[#bdbdba] to-[#f0f0ec]"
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
          className="absolute w-[18px] h-[18px] rounded-full pointer-events-none border border-white/55 bg-[radial-gradient(circle_at_35%_25%,#fff_0%,#e3e3df_42%,#a5a5a2_100%)] shadow-[inset_0_1px_1px_rgba(255,255,255,.8),0_3px_10px_rgba(0,0,0,.55)] transition-transform group-hover/slider:scale-105"
          style={{ left: `calc(${percent}% - 9px)` }}
        />
      </div>
    </div>
  )
}
