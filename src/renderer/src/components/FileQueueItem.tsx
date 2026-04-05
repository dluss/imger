import React, { useState } from 'react'
import { Trash2, Check, AlertCircle, Loader2, Film, Image as ImageIcon } from 'lucide-react'
import { cn, formatBytes, formatSavings } from '../lib/utils'
import { useAppStore } from '../store/useAppStore'
import type { FileItem } from '../types'

interface FileQueueItemProps {
  file: FileItem
  onClick?: () => void
  isSelected?: boolean
}

export const FileQueueItem: React.FC<FileQueueItemProps> = ({ file, onClick, isSelected }) => {
  const { removeFile } = useAppStore()
  const [imgError, setImgError] = useState(false)
  const savings = file.outputSize && file.size ? formatSavings(file.size, file.outputSize) : null

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-xl border cursor-pointer transition-all duration-100',
        isSelected
          ? 'border-accent/60'
          : 'border-white/10 hover:border-white/20',
        file.status === 'error' && 'border-danger/40'
      )}
      onClick={onClick}
      style={{
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        background: 'rgba(8, 10, 16, 0.72)',
      }}
    >
      {/* Thumbnail */}
      <div className="relative aspect-square bg-black/40">
        {file.preview && !imgError ? (
          <img
            src={file.preview}
            alt={file.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {file.isVideo ? (
              <Film size={32} className="text-white/25" />
            ) : (
              <ImageIcon size={32} className="text-white/25" />
            )}
          </div>
        )}

        {file.status === 'processing' && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Loader2 size={24} className="animate-spin text-accent" />
          </div>
        )}

        {/* Top overlay row */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-2">
          <span className="text-[11px] font-bold uppercase bg-black/60 text-white/75 px-1.5 py-0.5 rounded">
            {file.ext}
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
              className="w-6 h-6 rounded-md bg-black/65 flex items-center justify-center text-white/50 hover:text-danger hover:bg-danger/20 transition-all flex-shrink-0"
              title="Remove file"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Info — solid dark bg so text is always readable */}
      <div
        className="px-3 py-3"
        style={{ background: 'rgba(6, 8, 14, 0.88)' }}
      >
        <div className="text-[13px] text-text font-medium truncate leading-snug" title={file.name}>
          {file.name}
        </div>
        <div className="mt-1 flex items-center gap-2 text-[12px]">
          <span className="text-text-muted">{formatBytes(file.size)}</span>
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
}
