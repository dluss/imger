import React, { useEffect, useState } from 'react'
import { X, Film, Image as ImageIcon, FolderOpen } from 'lucide-react'
import { cn, formatBytes } from '../lib/utils'
import { formatTimelineTime, parseTimecode } from '../lib/timecode'
import type { FileItem } from '../types'
import { useAppStore } from '../store/useAppStore'

interface PreviewPanelProps {
  file: FileItem
  onClose: () => void
}

interface ExifData {
  title: string
  description: string
  creator: string
  copyright: string
  keywords: string
  width: number
  height: number
  format: string
  dateTaken: string
  gpsLat: number | null
  gpsLon: number | null
  cameraMake: string
  cameraModel: string
}

const MetaRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-[10px] font-semibold uppercase tracking-wider text-text-subtle">{label}</span>
    <span className="text-[12px] text-text leading-snug break-words">{value}</span>
  </div>
)

export const PreviewPanel: React.FC<PreviewPanelProps> = ({ file, onClose }) => {
  const mode = useAppStore((state) => state.mode)
  const [outputPreview, setOutputPreview] = useState<string | null>(null)
  const [exif, setExif] = useState<ExifData | null>(null)
  const [exifLoading, setExifLoading] = useState(false)

  useEffect(() => {
    if (file.outputPath && !file.isVideo) {
      window.api.getImagePreview(file.outputPath).then(setOutputPreview).catch(() => {})
    } else {
      setOutputPreview(null)
    }
  }, [file.outputPath, file.isVideo])

  // Load EXIF for image files
  useEffect(() => {
    if (file.isVideo) return
    setExif(null)
    setExifLoading(true)
    window.api.readExif(file.path)
      .then(setExif)
      .catch(() => {})
      .finally(() => setExifLoading(false))
  }, [file.path, file.isVideo])

  const previewSrc = file.framePreview || outputPreview || file.preview || null
  const previewSeconds = file.framePreviewTimestamp
    ? parseTimecode(file.framePreviewTimestamp)
    : null
  const saved =
    file.outputSize != null && file.size > 0
      ? Math.round(((file.size - file.outputSize) / file.size) * 100)
      : null

  const hasExifContent = exif && (
    exif.title || exif.description || exif.creator || exif.copyright ||
    exif.keywords || exif.width || exif.dateTaken || exif.cameraMake || exif.gpsLat != null
  )

  return (
    <div className="glass w-72 border-l flex flex-col flex-shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/8 flex-shrink-0">
        <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-text-subtle">
          {file.isVideo ? 'Frame preview' : 'Preview'}
        </span>
        <button
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center rounded-md text-text-muted hover:text-text hover:bg-white/8 transition-colors"
        >
          <X size={14} />
        </button>
      </div>

      {/* Thumbnail */}
      <div className={cn(
        'queue-card-thumb relative h-[200px] overflow-hidden border-b border-border/8 flex-shrink-0',
        mode === 'remove-bg' && outputPreview && 'transparency-grid'
      )}>
        {previewSrc ? (
          <img
            src={previewSrc}
            alt={file.framePreview ? `Frame from ${file.name}` : file.name}
            className="w-full h-full object-contain"
          />
        ) : file.isVideo ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-subtle text-[13px]">
            <Film size={28} className="text-text-muted" />No preview
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-subtle text-[13px]">
            <ImageIcon size={28} className="text-text-muted" />No preview
          </div>
        )}

        {file.framePreviewLoading && (
          <div className="queue-card-scrim absolute inset-0 flex flex-col items-center justify-center gap-2 backdrop-blur-[2px] text-white/70" aria-live="polite">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white/85" />
            <span className="text-[11px] font-medium">Rendering selected frame</span>
          </div>
        )}

        {previewSeconds !== null && !file.framePreviewLoading && (
          <span className="queue-card-overlay--strong queue-card-overlay absolute bottom-2 right-2 rounded-md px-2 py-1 font-mono text-[10px] tabular-nums backdrop-blur-md">
            {formatTimelineTime(previewSeconds)}
          </span>
        )}
      </div>

      {/* Scrollable content */}
      <div className="p-4 flex flex-col gap-4 overflow-y-auto flex-1 min-h-0">
        {/* File info */}
        <div>
          <p className="text-[14px] font-medium text-text truncate" title={file.name}>{file.name}</p>
          <p className="text-[12px] text-text-muted uppercase mt-1">{file.ext}</p>
        </div>

        {/* Size stats */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-[13px]">
            <span className="text-text-muted">Original</span>
            <span className="text-text">{formatBytes(file.size)}</span>
          </div>
          {exif?.width ? (
            <div className="flex justify-between text-[13px]">
              <span className="text-text-muted">Dimensions</span>
              <span className="text-text">{exif.width} × {exif.height}</span>
            </div>
          ) : null}
          {file.isVideo && file.duration ? (
            <div className="flex justify-between text-[13px]">
              <span className="text-text-muted">Duration</span>
              <span className="font-mono text-text tabular-nums">{formatTimelineTime(file.duration)}</span>
            </div>
          ) : null}
          {file.isVideo && previewSeconds !== null ? (
            <div className="flex justify-between text-[13px]">
              <span className="text-text-muted">Selected frame</span>
              <span className="font-mono text-text tabular-nums">{formatTimelineTime(previewSeconds)}</span>
            </div>
          ) : null}
          {file.outputSize != null && mode !== 'remove-bg' && (
            <>
              <div className="flex justify-between text-[13px]">
                <span className="text-text-muted">Output</span>
                <span className={cn(file.outputSize < file.size ? 'text-success' : 'text-warning')}>
                  {formatBytes(file.outputSize)}
                </span>
              </div>
              {saved !== null && (
                <div className="flex justify-between text-[13px]">
                  <span className="text-text-muted">Saved</span>
                  <span className={cn(saved > 0 ? 'text-success' : 'text-warning')}>
                    {saved > 0 ? `-${saved}%` : `+${Math.abs(saved)}%`}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* EXIF / Metadata section */}
        {!file.isVideo && (
          <div>
            <div className="flex items-center gap-2 pt-3 mb-3 border-t border-border/8">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-subtle">
                Embedded Metadata
              </span>
            </div>

            {exifLoading && (
              <p className="text-[12px] text-text-subtle">Reading…</p>
            )}

            {!exifLoading && !hasExifContent && (
              <p className="text-[12px] text-text-subtle italic">No metadata found</p>
            )}

            {!exifLoading && hasExifContent && (
              <div className="flex flex-col gap-3">
                {exif!.title && <MetaRow label="Title" value={exif!.title} />}
                {exif!.description && <MetaRow label="Description" value={exif!.description} />}
                {exif!.creator && <MetaRow label="Creator" value={exif!.creator} />}
                {exif!.copyright && <MetaRow label="Copyright" value={exif!.copyright} />}
                {exif!.keywords && <MetaRow label="Keywords" value={exif!.keywords} />}
                {exif!.cameraMake && (
                  <MetaRow label="Camera" value={[exif!.cameraMake, exif!.cameraModel].filter(Boolean).join(' ')} />
                )}
                {exif!.dateTaken && (
                  <MetaRow label="Date taken" value={new Date(exif!.dateTaken).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })} />
                )}
                {exif!.gpsLat != null && exif!.gpsLon != null && (
                  <MetaRow label="GPS" value={`${exif!.gpsLat.toFixed(5)}, ${exif!.gpsLon.toFixed(5)}`} />
                )}
              </div>
            )}
          </div>
        )}

        {/* Saved output */}
        {file.outputPath && (
          <div>
            <div className="flex items-center gap-2 pt-3 mb-3 border-t border-border/8">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-subtle">
                Saved As
              </span>
            </div>
            <div className="info-surface flex items-center gap-2 rounded-lg p-3">
              <span
                className="min-w-0 flex-1 truncate font-mono text-[12px] text-text"
                title={file.outputPath}
              >
                {file.outputPath.split(/[/\\]/).pop()}
              </span>
              <button
                type="button"
                onClick={() => {
                  const directory = file.outputPath!.replace(/[/\\][^/\\]+$/, '')
                  if (directory) void window.api.openOutputFolder(directory)
                }}
                className="shrink-0 rounded-md p-1 text-text-muted transition-colors hover:bg-text/[0.06] hover:text-text"
                title="Show in folder"
                aria-label="Show in folder"
              >
                <FolderOpen size={14} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}

        {/* Error */}
        {file.error && (
          <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-[12px] text-danger">
            {file.error}
          </div>
        )}
      </div>
    </div>
  )
}
