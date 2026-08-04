import React, { useEffect, useRef, useState } from 'react'
import { Loader2, MousePointerClick, Layers, Eraser } from 'lucide-react'
import { Select } from '../ui/Select'
import { Slider } from '../ui/Slider'
import { Toggle } from '../ui/Toggle'
import { OutputNamingSection } from '../ui/OutputNamingSection'
import { useAppStore } from '../../store/useAppStore'
import type { MetadataFields } from '../../types'
import { cn } from '../../lib/utils'

const FORMAT_OPTIONS = [
  { value: 'original', label: 'Keep original' },
  { value: 'jpg', label: 'JPEG' },
  { value: 'png', label: 'PNG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
]

const inputClass = 'w-full rounded-md text-[13px] px-3 text-text transition-all resize-none'
const inputStyle = { background: 'rgba(20,20,23,0.76)', border: '1px solid rgba(255,255,255,0.12)' }

// ─── Field wrapper ────────────────────────────────────────────
const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({
  label, hint, children,
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between">
      <span className="text-[13px] text-text-muted">{label}</span>
      {hint && <span className="text-[11px] text-text-subtle">{hint}</span>}
    </div>
    {children}
  </div>
)

// ─── Section divider with label ───────────────────────────────
const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-2 pt-1">
    <span className="text-[10px] font-semibold uppercase tracking-wider text-text-subtle/60 whitespace-nowrap">
      {children}
    </span>
    <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />
  </div>
)

// ─── Shared fields form ───────────────────────────────────────
const FieldsForm: React.FC<{
  values: Partial<MetadataFields>
  onChange: (patch: Partial<MetadataFields>) => void
  loading?: boolean
}> = ({ values, onChange, loading }) => (
  <div className="flex flex-col gap-4">
    {loading && (
      <div className="flex items-center gap-2 text-[12px] text-text-muted">
        <Loader2 size={12} className="animate-spin text-accent" />
        Reading existing metadata…
      </div>
    )}

    <SectionLabel>Authorship</SectionLabel>

    <Field label="Title">
      <input
        type="text"
        value={values.title ?? ''}
        onChange={(e) => onChange({ title: e.target.value })}
        placeholder="e.g. Sunset over the ocean"
        className={`${inputClass} h-9`}
        style={inputStyle}
      />
    </Field>

    <Field label="Description">
      <textarea
        value={values.description ?? ''}
        onChange={(e) => onChange({ description: e.target.value })}
        placeholder="Brief description of the image content"
        rows={3}
        className={`${inputClass} py-2 leading-relaxed`}
        style={inputStyle}
      />
    </Field>

    <Field label="Creator / Artist">
      <input
        type="text"
        value={values.creator ?? ''}
        onChange={(e) => onChange({ creator: e.target.value })}
        placeholder="e.g. Jane Smith"
        className={`${inputClass} h-9`}
        style={inputStyle}
      />
    </Field>

    <Field label="Copyright">
      <input
        type="text"
        value={values.copyright ?? ''}
        onChange={(e) => onChange({ copyright: e.target.value })}
        placeholder="e.g. © 2025 Jane Smith"
        className={`${inputClass} h-9`}
        style={inputStyle}
      />
    </Field>

    <Field label="Keywords" hint="Comma-separated">
      <input
        type="text"
        value={values.keywords ?? ''}
        onChange={(e) => onChange({ keywords: e.target.value })}
        placeholder="e.g. nature, landscape, sunset"
        className={`${inputClass} h-9`}
        style={inputStyle}
      />
    </Field>

    <SectionLabel>Date &amp; Location</SectionLabel>

    <Field label="Date Taken">
      <input
        type="datetime-local"
        value={values.dateTaken ? values.dateTaken.slice(0, 16) : ''}
        onChange={(e) => onChange({ dateTaken: e.target.value ? new Date(e.target.value).toISOString() : '' })}
        className={`${inputClass} h-9`}
        style={{ ...inputStyle, colorScheme: 'dark' }}
      />
    </Field>

    <div className="grid grid-cols-2 gap-2">
      <Field label="Latitude">
        <input
          type="number"
          step="any"
          value={values.latitude ?? ''}
          onChange={(e) => onChange({ latitude: e.target.value })}
          placeholder="e.g. 40.7128"
          className={`${inputClass} h-9`}
          style={inputStyle}
        />
      </Field>
      <Field label="Longitude">
        <input
          type="number"
          step="any"
          value={values.longitude ?? ''}
          onChange={(e) => onChange({ longitude: e.target.value })}
          placeholder="e.g. -74.006"
          className={`${inputClass} h-9`}
          style={inputStyle}
        />
      </Field>
    </div>

    <SectionLabel>Camera</SectionLabel>

    <div className="grid grid-cols-2 gap-2">
      <Field label="Make">
        <input
          type="text"
          value={values.cameraMake ?? ''}
          onChange={(e) => onChange({ cameraMake: e.target.value })}
          placeholder="e.g. Canon"
          className={`${inputClass} h-9`}
          style={inputStyle}
        />
      </Field>
      <Field label="Model">
        <input
          type="text"
          value={values.cameraModel ?? ''}
          onChange={(e) => onChange({ cameraModel: e.target.value })}
          placeholder="e.g. EOS R5"
          className={`${inputClass} h-9`}
          style={inputStyle}
        />
      </Field>
    </div>
  </div>
)

// ─── Main panel ───────────────────────────────────────────────
export const MetadataPanel: React.FC = () => {
  const {
    metadataSettings, updateMetadataSettings,
    fileMetadata, setFileMetadata,
    files, selectedFileId,
  } = useAppStore()

  const metaMode = metadataSettings.mode
  const [loading, setLoading] = useState(false)
  const loadedFor = useRef<string | null>(null)

  const selectedFile = files.find((f) => f.id === selectedFileId && !f.isVideo) ?? null

  // Per-file: auto-load EXIF when a new file is selected
  useEffect(() => {
    if (metaMode !== 'perFile' || !selectedFile) return
    if (loadedFor.current === selectedFile.id) return
    const existing = fileMetadata[selectedFile.id]
    if (existing && Object.values(existing).some((v) => v)) {
      loadedFor.current = selectedFile.id
      return
    }
    let cancelled = false
    setLoading(true)
    window.api.readExif(selectedFile.path)
      .then((exif) => {
        if (cancelled) return
        loadedFor.current = selectedFile.id
        setFileMetadata(selectedFile.id, {
          title:       exif.title       || '',
          description: exif.description || '',
          creator:     exif.creator     || '',
          copyright:   exif.copyright   || '',
          keywords:    exif.keywords    || '',
          dateTaken:   exif.dateTaken   || '',
          latitude:    exif.gpsLat != null ? String(exif.gpsLat) : '',
          longitude:   exif.gpsLon != null ? String(exif.gpsLon) : '',
          cameraMake:  exif.cameraMake  || '',
          cameraModel: exif.cameraModel || '',
        })
      })
      .catch(() => { if (!cancelled) loadedFor.current = selectedFile.id })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [selectedFile?.id, metaMode]) // eslint-disable-line react-hooks/exhaustive-deps

  const perFileValues: Partial<MetadataFields> = selectedFile
    ? (fileMetadata[selectedFile.id] ?? {})
    : {}

  const EMPTY_FIELDS: Partial<MetadataFields> = {
    title: '', description: '', creator: '', copyright: '', keywords: '',
    dateTaken: '', latitude: '', longitude: '', cameraMake: '', cameraModel: '',
  }

  const batchHasValues = [
    metadataSettings.title, metadataSettings.description, metadataSettings.creator,
    metadataSettings.copyright, metadataSettings.keywords, metadataSettings.dateTaken,
    metadataSettings.latitude, metadataSettings.longitude,
    metadataSettings.cameraMake, metadataSettings.cameraModel,
  ].some(Boolean)

  const perFileHasValues = Object.values(perFileValues).some(Boolean)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Metadata</h3>
        <p className="text-[13px] text-text-muted mt-1">
          Embed SEO &amp; authorship tags into images
        </p>
      </div>

      <div className="h-px bg-border" />

      {/* Mode toggle — Batch vs Per-file */}
      <div
        className="grid grid-cols-2 rounded-lg p-0.5 gap-0.5"
        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        {(['batch', 'perFile'] as const).map((m) => {
          const active = metaMode === m
          const Icon = m === 'batch' ? Layers : MousePointerClick
          return (
            <button
              key={m}
              onClick={() => updateMetadataSettings({ mode: m })}
              className={cn(
                'flex items-center justify-center gap-1.5 h-8 rounded-md text-[12px] font-medium transition-all',
                active ? 'text-text' : 'text-text-subtle hover:text-text-muted'
              )}
              style={active ? {
                background: 'rgba(255,255,255,0.14)',
                boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
              } : undefined}
            >
              <Icon size={12} strokeWidth={active ? 2.2 : 1.75} />
              {m === 'batch' ? 'All files' : 'Per file'}
            </button>
          )
        })}
      </div>

      {/* Strip existing metadata toggle — applies to both modes */}
      <button
        onClick={() => updateMetadataSettings({ stripExisting: !metadataSettings.stripExisting })}
        className={cn(
          'flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all',
          metadataSettings.stripExisting
            ? 'border border-danger/40'
            : 'border border-transparent hover:border-white/10'
        )}
        style={{
          background: metadataSettings.stripExisting
            ? 'rgba(220,38,38,0.08)'
            : 'rgba(255,255,255,0.04)',
        }}
      >
        <div className={cn(
          'mt-0.5 w-4 h-4 rounded flex items-center justify-center flex-shrink-0 transition-colors',
          metadataSettings.stripExisting ? 'bg-danger/80' : 'bg-white/10'
        )}>
          <Eraser size={9} strokeWidth={2.5} className={metadataSettings.stripExisting ? 'text-white' : 'text-text-subtle'} />
        </div>
        <div>
          <p className={cn(
            'text-[12px] font-semibold leading-none mb-1',
            metadataSettings.stripExisting ? 'text-danger' : 'text-text-muted'
          )}>
            Strip existing metadata
          </p>
          <p className="text-[11px] text-text-subtle leading-snug">
            {metadataSettings.stripExisting
              ? 'All original metadata will be removed. Only fields below are kept.'
              : 'Only filled fields are updated. Other fields stay unchanged.'}
          </p>
        </div>
      </button>

      {/* Batch mode — shared fields */}
      {metaMode === 'batch' && (
        <>
          {batchHasValues && (
            <button
              onClick={() => updateMetadataSettings(EMPTY_FIELDS)}
              className="self-start text-[12px] text-text-subtle hover:text-text-muted transition-colors"
            >
              Clear all fields
            </button>
          )}
          <FieldsForm
            values={metadataSettings}
            onChange={(patch) => updateMetadataSettings(patch)}
          />
        </>
      )}

      {/* Per-file mode */}
      {metaMode === 'perFile' && (
        <>
          {!selectedFile ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <MousePointerClick size={22} className="text-text-subtle" strokeWidth={1.5} />
              <p className="text-[13px] text-text-muted">Click a thumbnail to edit its metadata</p>
              <p className="text-[12px] text-text-subtle leading-relaxed max-w-[180px]">
                Each image gets its own title, description, and tags
              </p>
            </div>
          ) : (
            <>
              {/* Selected file label + clear fields */}
              <div className="flex items-center gap-2">
                <div
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] text-text-muted flex-1 min-w-0"
                  style={{ background: 'rgba(255,255,255,0.055)', border: '1px solid rgba(255,255,255,0.12)' }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
                  <span className="truncate font-medium text-text">{selectedFile.name}</span>
                </div>
                {perFileHasValues && (
                  <button
                    onClick={() => setFileMetadata(selectedFile.id, EMPTY_FIELDS)}
                    className="text-[11px] text-text-subtle hover:text-text-muted transition-colors whitespace-nowrap flex-shrink-0"
                    title="Clear all fields for this file"
                  >
                    Clear
                  </button>
                )}
              </div>

              <FieldsForm
                values={perFileValues}
                onChange={(patch) => setFileMetadata(selectedFile.id, patch)}
                loading={loading}
              />
            </>
          )}
        </>
      )}

      <div className="h-px bg-border" />

      {/* Output options */}
      <Toggle
        label="Overwrite originals"
        description="Save back to the source file instead of output folder"
        checked={metadataSettings.overwriteOriginals}
        onChange={(v) => updateMetadataSettings({ overwriteOriginals: v })}
      />

      <div className="h-px bg-border" />

      <Select
        label="Output format"
        value={metadataSettings.format}
        onChange={(e) =>
          updateMetadataSettings({ format: e.target.value as typeof metadataSettings.format })
        }
        options={FORMAT_OPTIONS}
      />

      {metadataSettings.format !== 'original' && (
        <Slider
          label="Quality"
          value={metadataSettings.quality}
          min={1}
          max={100}
          onChange={(q) => updateMetadataSettings({ quality: q })}
          unit="%"
        />
      )}

      <OutputNamingSection />
    </div>
  )
}
