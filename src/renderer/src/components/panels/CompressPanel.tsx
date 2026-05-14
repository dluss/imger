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

      <OutputNamingSection />

      <div className="rounded-lg bg-white/6 border border-white/10 p-4 flex flex-col gap-2">
        {[
          { fmt: 'JPEG', desc: 'Advanced encoding — big size reduction at any quality' },
          { fmt: 'PNG',  desc: 'Lossless palette optimization — no quality loss' },
          { fmt: 'WebP', desc: 'Best size-to-quality ratio for photos & graphics' },
          { fmt: 'AVIF', desc: 'Next-gen codec — smallest files, widest HDR support' },
        ].map(({ fmt, desc }) => (
          <div key={fmt} className="flex items-start gap-2.5">
            <span
              className="text-[10px] font-bold tracking-wide rounded px-1.5 py-0.5 flex-shrink-0 mt-px w-11 text-center"
              style={{ background: 'rgba(91,109,245,0.15)', color: 'rgba(160,170,255,0.9)' }}
            >
              {fmt}
            </span>
            <span className="text-[12px] text-text-muted leading-snug">{desc}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
