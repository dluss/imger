import React from 'react'
import { useAppStore } from '../../store/useAppStore'
import type { OutputFormat } from '../../types'
import { cn } from '../../lib/utils'
import { OutputNamingSection } from '../ui/OutputNamingSection'

const FORMATS: { value: OutputFormat; label: string; desc: string }[] = [
  { value: 'webp', label: 'WebP', desc: 'Best for web' },
  { value: 'avif', label: 'AVIF', desc: 'Smallest size' },
  { value: 'png', label: 'PNG', desc: 'Lossless' },
  { value: 'jpg', label: 'JPEG', desc: 'Universal' },
  { value: 'tiff', label: 'TIFF', desc: 'Print quality' },
  { value: 'gif', label: 'GIF', desc: 'Animated' },
]

export const ConvertPanel: React.FC = () => {
  const { convertSettings, updateConvertSettings } = useAppStore()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Convert</h3>
        <p className="text-[13px] text-text-muted mt-1">Change image format</p>
      </div>

      <div className="h-px bg-border/10" />

      <div className="flex flex-col gap-2.5">
        <span className="text-[13px] text-text-muted">Target format</span>
        <div className="grid grid-cols-2 gap-2">
          {FORMATS.map((fmt) => {
            const active = convertSettings.targetFormat === fmt.value
            return (
              <button
                key={fmt.value}
                onClick={() => updateConvertSettings({ targetFormat: fmt.value })}
                className={cn(
                  'flex flex-col items-start gap-1 px-3 py-3 rounded-lg border text-left transition-colors',
                  active
                    ? 'border-accent bg-accent-subtle text-text'
                    : 'border-white/10 bg-white/6 text-text-muted hover:border-white/22 hover:text-text'
                )}
              >
                <span className={cn('text-[14px] font-semibold', active ? 'text-accent' : 'text-text')}>
                  {fmt.label}
                </span>
                <span className="text-[12px]">{fmt.desc}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="rounded-lg bg-white/6 border border-white/10 p-4 text-[13px] text-text-muted leading-relaxed">
        Converts all queued images to{' '}
        <span className="text-text font-medium uppercase">{convertSettings.targetFormat}</span>.
        {' '}Original files are not modified.
      </div>

      <OutputNamingSection />
    </div>
  )
}
