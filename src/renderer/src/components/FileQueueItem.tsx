import React, { useEffect, useState } from 'react'
import { Trash2, Check, AlertCircle, Loader2, Film, Image as ImageIcon } from 'lucide-react'
import { cn, formatBytes, formatSavings } from '../lib/utils'
import { useAppStore } from '../store/useAppStore'
import type { FileItem } from '../types'
import { formatTimelineTime, parseTimecode } from '../lib/timecode'

interface FileQueueItemProps {
  file: FileItem
  onClick?: () => void
  isSelected?: boolean
}

export const FileQueueItem: React.FC<FileQueueItemProps> = React.memo(({ file, onClick, isSelected }) => {
  const removeFile = useAppStore((state) => state.removeFile)
  const mode = useAppStore((state) => state.mode)
  const [imgError, setImgError] = useState(false)
  const [processedPreview, setProcessedPreview] = useState<string | null>(null)
  const savings = mode !== 'remove-bg' && file.outputSize && file.size ? formatSavings(file.size, file.outputSize) : null
  const previewSrc = file.framePreview || processedPreview || file.preview
  const previewSeconds = file.framePreviewTimestamp
    ? parseTimecode(file.framePreviewTimestamp)
    : null

  useEffect(() => setImgError(false), [previewSrc])

  useEffect(() => {
    let active = true
    if (!file.outputPath || file.isVideo) {
      setProcessedPreview(null)
      return () => { active = false }
    }
    window.api.getImagePreview(file.outputPath)
      .then((preview) => { if (active) setProcessedPreview(preview) })
      .catch(() => { if (active) setProcessedPreview(null) })
    return () => { active = false }
  }, [file.outputPath, file.isVideo])

  // Once the file is written, the card should describe the result rather than
  // the input - the badge and preview already switched, so the name and size
  // were the odd ones out.
  const isDone = file.status === 'done' && Boolean(file.outputPath)
  const displayPath = isDone ? file.outputPath : undefined
  const displayName = displayPath ? displayPath.split(/[/\\]/).pop()! : file.name
  const displaySize = isDone && file.outputSize != null ? file.outputSize : file.size

  return (
    <div
      className={cn(
        'queue-card group relative overflow-hidden rounded-xl border cursor-pointer transition-all duration-100',
        isSelected && 'queue-card--selected',
        file.status === 'error' && 'queue-card--error'
      )}
      onClick={onClick}
    >
      {/* Thumbnail */}
      <div className={cn('queue-card-thumb relative aspect-square', mode === 'remove-bg' && processedPreview && 'transparency-grid')}>
        {previewSrc && !imgError ? (
          <img
            src={previewSrc}
            alt={file.framePreview ? `Frame from ${file.name}` : file.name}
            className={cn('w-full h-full', file.isVideo || processedPreview ? 'object-contain' : 'object-cover')}
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {file.isVideo ? (
              <Film size={32} className="text-text-subtle" />
            ) : (
              <ImageIcon size={32} className="text-text-subtle" />
            )}
          </div>
        )}

        {file.status === 'processing' && (
          <div className="queue-card-scrim absolute inset-0 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin text-accent" />
          </div>
        )}

        {file.framePreviewLoading && (
          <div className="queue-card-scrim absolute inset-0 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white/85">
            <Loader2 size={21} className="animate-spin" />
            <span className="text-[11px] font-medium">Updating frame</span>
          </div>
        )}

        {file.framePreviewError && !file.framePreviewLoading && (
          <div className="queue-card-overlay--strong queue-card-overlay absolute inset-x-3 bottom-3 rounded-lg px-2.5 py-2 text-center text-[10px] backdrop-blur-md">
            {file.framePreviewError}
          </div>
        )}

        {/* Top overlay row */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-2">
          <span className="queue-card-overlay text-[11px] font-bold uppercase px-1.5 py-0.5 rounded">
            {mode === 'remove-bg' && file.status === 'done' ? 'PNG' : file.ext}
          </span>

          <div className="flex items-center gap-1">
            {file.status === 'done' && (
              <span className="w-6 h-6 rounded-md bg-success flex items-center justify-center flex-shrink-0">
                <Check size={13} className="text-white" strokeWidth={2.5} />
              </span>
            )}
            {file.status === 'error' && (
              <span className="w-6 h-6 rounded-md bg-danger flex items-center justify-center flex-shrink-0">
                <AlertCircle size={13} className="text-white" />
              </span>
            )}
            <button
              onClick={(e) => { e.stopPropagation(); removeFile(file.id) }}
              className="queue-card-overlay--strong queue-card-overlay w-6 h-6 rounded-md flex items-center justify-center hover:text-danger transition-all flex-shrink-0"
              title="Remove file"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>

        {previewSeconds !== null && !file.framePreviewLoading && (
          <span className="queue-card-overlay--strong queue-card-overlay absolute bottom-2 left-2 rounded-md px-1.5 py-1 font-mono text-[10px] tabular-nums backdrop-blur-md">
            {formatTimelineTime(previewSeconds)}
          </span>
        )}
      </div>

      {/* Info — opaque surface so text is always readable */}
      <div className="queue-card-info px-3 py-3">
        <div
          className="text-[13px] text-text font-medium truncate leading-snug"
          title={displayPath ?? displayName}
        >
          {displayName}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[12px]">
          <span className="text-text-muted">{formatBytes(displaySize)}</span>
          {savings && (
            <span className={cn('font-medium', savings.startsWith('-') ? 'text-success' : 'text-warning')}>
              {savings}
            </span>
          )}
        </div>
        {file.error && (
          <div className="mt-1 text-[11px] text-danger truncate" title={file.error}>
            {file.error}
          </div>
        )}
      </div>
    </div>
  )
}, (previous, next) => previous.file === next.file && previous.isSelected === next.isSelected)

FileQueueItem.displayName = 'FileQueueItem'
