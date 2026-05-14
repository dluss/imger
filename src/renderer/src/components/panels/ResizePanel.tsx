import React from 'react'
import { Lock, Unlock, Info } from 'lucide-react'
import { Select } from '../ui/Select'
import { Toggle } from '../ui/Toggle'
import { OutputNamingSection } from '../ui/OutputNamingSection'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'

const FIT_OPTIONS = [
  { value: 'inside', label: 'Fit inside (no crop)' },
  { value: 'cover', label: 'Cover (may crop edges)' },
  { value: 'contain', label: 'Contain (letterbox)' },
  { value: 'fill', label: 'Fill (stretch to fit)' },
  { value: 'outside', label: 'Outside (extend canvas)' },
]

const FORMAT_OPTIONS = [
  { value: 'original', label: 'Keep original' },
  { value: 'jpg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
]

export const ResizePanel: React.FC = () => {
  const { resizeSettings, updateResizeSettings } = useAppStore()
  const { lockAspect, fit } = resizeSettings

  // In proportional mode, only one axis can be set — switching clears the other
  const handleWidthChange = (val: string) => {
    if (lockAspect) {
      updateResizeSettings({ width: val ? Number(val) : undefined, height: undefined })
    } else {
      updateResizeSettings({ width: val ? Number(val) : undefined })
    }
  }

  const handleHeightChange = (val: string) => {
    if (lockAspect) {
      updateResizeSettings({ height: val ? Number(val) : undefined, width: undefined })
    } else {
      updateResizeSettings({ height: val ? Number(val) : undefined })
    }
  }

  // When switching to proportional, clear whichever field isn't the primary one
  const handleToggleLock = () => {
    if (!lockAspect) {
      // Switching to proportional: keep only width (or height if width empty)
      const keepWidth = resizeSettings.width !== undefined
      updateResizeSettings({
        lockAspect: true,
        height: keepWidth ? undefined : resizeSettings.height,
        width: keepWidth ? resizeSettings.width : undefined,
      })
    } else {
      updateResizeSettings({ lockAspect: false })
    }
  }

  const widthDisabled = lockAspect && resizeSettings.height !== undefined && resizeSettings.height > 0
  const heightDisabled = lockAspect && resizeSettings.width !== undefined && resizeSettings.width > 0

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Resize</h3>
        <p className="text-[13px] text-text-muted mt-1">Change image dimensions</p>
      </div>

      <div className="h-px bg-border" />

      {/* Dimensions section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-text-muted">Dimensions (px)</span>
          <button
            onClick={handleToggleLock}
            className={cn(
              'flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium transition-all',
              lockAspect
                ? 'bg-accent-subtle border border-accent/25 text-accent'
                : 'bg-white/6 border border-white/10 text-text-muted hover:text-text hover:border-white/20'
            )}
            title={lockAspect ? 'Proportional — click for exact dimensions' : 'Exact — click for proportional'}
          >
            {lockAspect ? <Lock size={11} /> : <Unlock size={11} />}
            {lockAspect ? 'Proportional' : 'Exact'}
          </button>
        </div>

        <div className="flex items-end gap-2">
          {/* Width */}
          <div className="flex-1 flex flex-col gap-1.5">
            <span className={cn('text-[12px]', widthDisabled ? 'text-text-subtle/40' : 'text-text-subtle')}>
              Width
            </span>
            <input
              type="number"
              min={1}
              placeholder="Auto"
              disabled={widthDisabled}
              value={resizeSettings.width ?? ''}
              onChange={(e) => handleWidthChange(e.target.value)}
              className={cn(
                'h-9 w-full rounded-md text-[14px] px-3 transition-all',
                widthDisabled ? 'text-text-subtle/30 cursor-not-allowed' : 'text-text'
              )}
              style={{
                background: widthDisabled ? 'rgba(20,25,38,0.4)' : 'rgba(20,25,38,0.75)',
                border: `1px solid ${widthDisabled ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)'}`,
              }}
            />
          </div>

          {/* Lock connector */}
          <div className="flex flex-col items-center gap-0.5 mb-1 flex-shrink-0">
            <div className={cn('w-px h-2.5', lockAspect ? 'bg-accent/40' : 'bg-white/10')} />
            <div className={cn(
              'w-6 h-6 rounded-md flex items-center justify-center',
              lockAspect ? 'text-accent' : 'text-white/20'
            )}>
              {lockAspect ? <Lock size={12} /> : <Unlock size={12} />}
            </div>
            <div className={cn('w-px h-2.5', lockAspect ? 'bg-accent/40' : 'bg-white/10')} />
          </div>

          {/* Height */}
          <div className="flex-1 flex flex-col gap-1.5">
            <span className={cn('text-[12px]', heightDisabled ? 'text-text-subtle/40' : 'text-text-subtle')}>
              Height
            </span>
            <input
              type="number"
              min={1}
              placeholder="Auto"
              disabled={heightDisabled}
              value={resizeSettings.height ?? ''}
              onChange={(e) => handleHeightChange(e.target.value)}
              className={cn(
                'h-9 w-full rounded-md text-[14px] px-3 transition-all',
                heightDisabled ? 'text-text-subtle/30 cursor-not-allowed' : 'text-text'
              )}
              style={{
                background: heightDisabled ? 'rgba(20,25,38,0.4)' : 'rgba(20,25,38,0.75)',
                border: `1px solid ${heightDisabled ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.12)'}`,
              }}
            />
          </div>
        </div>

        {/* Contextual hint — no border, just subtle background */}
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-white/6 border border-white/10">
          <Info size={12} className={cn('flex-shrink-0 mt-0.5', lockAspect ? 'text-accent/50' : 'text-text-subtle/50')} />
          <p className="text-[12px] text-text-subtle leading-relaxed">
            {lockAspect
              ? 'Set width or height — the other axis is calculated automatically per image to preserve proportions.'
              : 'Both dimensions are applied exactly. Choose a fit mode to control how the image fills the target area.'}
          </p>
        </div>
      </div>

      {/* Fit mode — only shown in exact mode */}
      {!lockAspect && (
        <>
          <Select
            label="Fit mode"
            value={fit}
            onChange={(e) => updateResizeSettings({ fit: e.target.value as typeof resizeSettings.fit })}
            options={FIT_OPTIONS}
          />

          {(fit === 'cover' || fit === 'fill') && (
            <Toggle
              label="Smart crop"
              description="Auto-focus on faces and subjects when cropping"
              checked={resizeSettings.crop}
              onChange={(v) => updateResizeSettings({ crop: v })}
            />
          )}
        </>
      )}

      <Select
        label="Output format"
        value={resizeSettings.format}
        onChange={(e) => updateResizeSettings({ format: e.target.value as typeof resizeSettings.format })}
        options={FORMAT_OPTIONS}
      />

      <OutputNamingSection />
    </div>
  )
}
