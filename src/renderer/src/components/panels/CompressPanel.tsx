import React from 'react'
import { Slider } from '../ui/Slider'
import { Select } from '../ui/Select'
import { OutputNamingSection } from '../ui/OutputNamingSection'
import { useAppStore } from '../../store/useAppStore'

const FORMAT_OPTIONS = [
  { value: 'original', label: 'Keep original' },
  { value: 'jpg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
]

export const CompressPanel: React.FC = () => {
  const { compressSettings, updateCompressSettings } = useAppStore()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Compression</h3>
        <p className="text-[13px] text-text-muted mt-1">Reduce file size with quality control</p>
      </div>

      <div className="h-px bg-border/10" />

      <Slider
        label="Quality"
        value={compressSettings.quality}
        min={1}
        max={100}
        onChange={(q) => updateCompressSettings({ quality: q })}
        unit="%"
      />

      <Select
        label="Output format"
        value={compressSettings.format}
        onChange={(e) =>
          updateCompressSettings({ format: e.target.value as typeof compressSettings.format })
        }
        options={FORMAT_OPTIONS}
        description="Choose Keep original to preserve each file's current format."
      />

      <OutputNamingSection />

    </div>
  )
}
