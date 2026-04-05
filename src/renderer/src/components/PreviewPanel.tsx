import React, { useEffect, useState } from 'react'
import { X, Film, Image as ImageIcon } from 'lucide-react'
import { cn, formatBytes } from '../lib/utils'
import type { FileItem } from '../types'

interface PreviewPanelProps {
  file: FileItem
  onClose: () => void
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({ file, onClose }) => {
  const [outputPreview, setOutputPreview] = useState<string | null>(null)

  useEffect(() => {
    if (file.outputPath && !file.isVideo) {
      window.api.getImagePreview(file.outputPath).then(setOutputPreview).catch(() => {})
    } else {
      setOutputPreview(null)
    }
  }, [file.outputPath, file.isVideo])

  const previewSrc = outputPreview || file.preview || null
  const saved =
    file.outputSize != null && file.size > 0
      ? Math.round(((file.size - file.outputSize) / file.size) * 100)
      : null

  return (
    <div className="glass w-72 border-l flex flex-col flex-shrink-0">
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-text-subtle">Preview</span>
        <button
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center rounded-md text-text-muted hover:text-text hover:bg-white/8 transition-colors"
        >
          <X size={14} />
        </button>
      </div>

      <div className="relative overflow-hidden flex-shrink-0 bg-black/30" style={{ height: 220, borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        {file.isVideo && previewSrc ? (
          <img src={previewSrc} alt={file.name} className="w-full h-full object-contain" />
        ) : file.isVideo ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-subtle text-[13px]">
            <Film size={28} className="text-text-muted" />
            No preview
          </div>
        ) : previewSrc ? (
          <img src={previewSrc} alt={file.name} className="w-full h-full object-contain" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-text-subtle text-[13px]">
            <ImageIcon size={28} className="text-text-muted" />
            No preview
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col gap-4 overflow-y-auto flex-1">
        <div>
          <p className="text-[14px] font-medium text-text truncate" title={file.name}>{file.name}</p>
          <p className="text-[12px] text-text-muted uppercase mt-1">{file.ext}</p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-[13px]">
            <span className="text-text-muted">Original</span>
            <span className="text-text">{formatBytes(file.size)}</span>
          </div>
          {file.outputSize != null && (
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

        {file.outputPath && (
          <div className="p-3 bg-black/25 rounded-lg text-[12px] text-text-muted break-all font-mono leading-relaxed" style={{ border: '1px solid rgba(255,255,255,0.07)' }}>
            {file.outputPath}
          </div>
        )}

        {file.error && (
          <div className="p-3 bg-danger/10 border border-danger/20 rounded-lg text-[12px] text-danger">
            {file.error}
          </div>
        )}
      </div>
    </div>
  )
}
