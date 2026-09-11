import React from 'react'
import { useAppStore } from '../../store/useAppStore'
import type { OutputFormat } from '../../types'
import { OutputNamingSection } from '../ui/OutputNamingSection'
import { Select } from '../ui/Select'

const FORMATS: { value: OutputFormat; label: string; desc: string }[] = [
  { value: 'webp', label: 'WebP', desc: 'Best balance for websites' },
  { value: 'avif', label: 'AVIF', desc: 'Smallest modern format' },
  { value: 'png', label: 'PNG', desc: 'Lossless with transparency' },
  { value: 'jpg', label: 'JPEG', desc: 'Most widely compatible' },
  { value: 'tiff', label: 'TIFF', desc: 'High-quality print workflows' },
  { value: 'gif', label: 'GIF', desc: 'Legacy animation format' },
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

      <Select
        label="Target format"
        value={convertSettings.targetFormat}
        onChange={(event) => updateConvertSettings({ targetFormat: event.target.value as OutputFormat })}
        options={FORMATS.map(({ value, label }) => ({ value, label }))}
        description={FORMATS.find((format) => format.value === convertSettings.targetFormat)?.desc}
      />

      <p className="text-[11px] leading-relaxed text-text-subtle">Original files are not modified.</p>

      <OutputNamingSection />
    </div>
  )
}
