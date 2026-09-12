import React, { useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { PRESETS } from '../../lib/presets'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'
import type { Preset, OutputFormat } from '../../types'
import { Select } from '../ui/Select'
import { OutputNamingSection } from '../ui/OutputNamingSection'

const FORMAT_OPTIONS = [
  { value: 'original', label: 'Keep original' },
  { value: 'jpg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
]

export const PresetsPanel: React.FC = () => {
  const { presetSettings, updatePresetSettings } = useAppStore()
  const [expandedGroup, setExpandedGroup] = useState<string | null>('Instagram')

  const selectPreset = (preset: Preset) => {
    updatePresetSettings({ preset: presetSettings.preset?.id === preset.id ? null : preset })
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Presets</h3>
        <p className="text-[13px] text-text-muted mt-1">Resize to platform-specific dimensions</p>
      </div>

      <div className="h-px bg-border/10" />

      {/* Selected preset summary */}
      {presetSettings.preset ? (
        <div className="rounded-lg bg-accent-subtle border border-accent/20 p-3.5">
          <div className="text-[13px] text-accent font-medium">{presetSettings.preset.name}</div>
          <div className="text-[12px] text-text-muted mt-0.5">
            {presetSettings.preset.width} × {presetSettings.preset.height}px · {presetSettings.preset.ratio}
          </div>
        </div>
      ) : (
        <div className="rounded-lg bg-white/6 border border-white/10 px-3.5 py-3 text-[12px] text-text-subtle leading-relaxed">
          Choose a preset below. Images will be cropped and resized to match the exact dimensions.
        </div>
      )}

      <Select
        label="Output format"
        value={presetSettings.format}
        onChange={(e) => updatePresetSettings({ format: e.target.value as OutputFormat | 'original' })}
        options={FORMAT_OPTIONS}
      />

      {/* Preset groups */}
      <div className="flex flex-col gap-0.5">
        {Object.entries(PRESETS).map(([group, presets]) => {
          const isExpanded = expandedGroup === group
          const activeInGroup = presets.some((p) => p.id === presetSettings.preset?.id)
          return (
            <div key={group}>
              <button
                onClick={() => setExpandedGroup(isExpanded ? null : group)}
                className={cn(
                  'w-full flex items-center justify-between px-2 py-2 rounded-md transition-colors',
                  isExpanded ? 'bg-white/6' : 'hover:bg-white/5'
                )}
              >
                <div className="flex items-center gap-2">
                  {activeInGroup && (
                    <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
                  )}
                  <span className={cn(
                    'text-[11px] font-bold uppercase tracking-[0.12em]',
                    isExpanded ? 'text-text' : 'text-text-subtle'
                  )}>
                    {group}
                  </span>
                </div>
                {isExpanded ? (
                  <ChevronDown size={12} className="text-text-subtle" />
                ) : (
                  <ChevronRight size={12} className="text-text-subtle" />
                )}
              </button>
              {isExpanded && (
                <div className="flex flex-col gap-0.5 mt-0.5 mb-2 ml-1">
                  {presets.map((preset) => {
                    const active = presetSettings.preset?.id === preset.id
                    return (
                      <button
                        key={preset.id}
                        onClick={() => selectPreset(preset)}
                        className={cn(
                          'flex items-center justify-between px-3 py-2.5 rounded-md text-left transition-colors',
                          active
                            ? 'bg-accent-subtle border border-accent/20'
                            : 'hover:bg-white/6 border border-transparent'
                        )}
                      >
                        <span className={cn(
                          'text-[13px] font-medium',
                          active ? 'text-accent' : 'text-text-muted hover:text-text'
                        )}>
                          {preset.name}
                        </span>
                        <span className="text-[12px] text-text-subtle tabular-nums flex-shrink-0 ml-2">
                          {preset.width}×{preset.height}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <OutputNamingSection />
    </div>
  )
}
