import React from 'react'
import { Slider } from '../ui/Slider'
import { Select } from '../ui/Select'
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

      <div className="h-px bg-border" />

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
      />

      <div className="rounded-lg bg-white/6 border border-white/10 p-4 text-[13px] text-text-muted leading-relaxed">
        <span className="text-text font-medium">TinyPNG-equivalent</span>
        {' '}— mozjpeg for JPEG with trellis quantization; palette compression for PNG.
      </div>
    </div>
  )
}
