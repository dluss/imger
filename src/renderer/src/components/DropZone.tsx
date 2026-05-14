import React, { useCallback, useState, useRef, useEffect } from 'react'
import { Upload, FolderOpen, Files } from 'lucide-react'
import { cn, createFileItem, isVideoFile } from '../lib/utils'
import { useAppStore } from '../store/useAppStore'

export const DropZone: React.FC = () => {
  const { addFiles, mode } = useAppStore()
  const [isDragOver, setIsDragOver] = useState(false)
  const dragCounter = useRef(0)

  // Reset drag state whenever window loses focus (dialogs, alt-tab, etc.)
  useEffect(() => {
    const reset = (e?: Event) => {
      e?.preventDefault()
      dragCounter.current = 0
      setIsDragOver(false)
    }
    window.addEventListener('blur', reset)
    window.addEventListener('dragend', reset)
    window.addEventListener('drop', reset)
    return () => {
      window.removeEventListener('blur', reset)
      window.removeEventListener('dragend', reset)
      window.removeEventListener('drop', reset)
    }
  }, [])

  const filterPathsByMode = useCallback(
    (paths: string[]) => {
      if (mode === 'extract') return paths.filter((p) => isVideoFile(p))
      if (mode !== 'home' && mode !== 'download' && mode !== 'rename') {
        return paths.filter((p) => !isVideoFile(p))
      }
      return paths
    },
    [mode]
  )

  const processDroppedPaths = useCallback(
    async (paths: string[]) => {
      const items = await Promise.all(
        paths.map(async (p) => {
          const item = createFileItem(p)
          if (!item.isVideo) {
            try {
              item.preview = await window.api.getImagePreview(p)
              const meta = await window.api.getImageMeta(p)
              item.size = meta.size
              item.width = meta.width
              item.height = meta.height
            } catch {}
          } else {
            try {
              item.preview = await window.api.getVideoThumbnail(p)
              item.size = await window.api.getFileSize(p)
            } catch {}
          }
          return item
        })
      )
      addFiles(items)
    },
    [addFiles]
  )

  const resolveNativePaths = useCallback((files: File[]) => {
    return files
      .map((file) => {
        const nativePath = window.api.getPathForFile(file)
        return nativePath || (file as File & { path?: string }).path || ''
      })
      .filter((p) => Boolean(p) && !p.startsWith('./'))
  }, [])

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    if (!e.dataTransfer.types.includes('Files')) return
    dragCounter.current++
    setIsDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    dragCounter.current--
    if (dragCounter.current <= 0) {
      dragCounter.current = 0
      setIsDragOver(false)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    dragCounter.current = 0
    setIsDragOver(false)
    const files = Array.from(e.dataTransfer.files || [])
    if (files.length === 0) return
    const paths = filterPathsByMode(resolveNativePaths(files))
    if (paths.length > 0) await processDroppedPaths(paths)
  }

  const handleBrowseFolder = async () => {
    const folder = await window.api.selectFolder()
    if (!folder) return
    const scanned = filterPathsByMode(await window.api.scanFolder(folder))
    if (scanned.length > 0) await processDroppedPaths(scanned)
  }

  const handleBrowseFiles = async () => {
    const picked = await window.api.selectFiles()
    if (picked.length > 0) await processDroppedPaths(picked)
  }

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="flex-1 h-full flex flex-col items-center justify-center"
    >
      <div className="flex flex-col items-center gap-7 w-full max-w-md px-8">
        <div
          className={cn(
            'glass-light w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-4 py-14 px-10 transition-all duration-150',
            isDragOver
              ? 'border-accent/60 bg-accent/10'
              : 'border-white/12'
          )}
        >
          <div
            className={cn(
              'w-24 h-24 rounded-2xl flex items-center justify-center transition-colors',
              isDragOver ? 'bg-accent text-white' : 'bg-white/8 text-text-muted'
            )}
          >
            <Upload size={44} strokeWidth={1.5} />
          </div>

          <div className="text-center">
            <p className="text-[16px] font-semibold text-text mb-1.5">
              {isDragOver
                ? 'Release to add files'
                : mode === 'extract'
                  ? 'Drop videos here'
                  : mode === 'rename'
                    ? 'Drop files here'
                    : 'Drop images here'}
            </p>
            <p className="text-[13px] text-text-muted leading-relaxed">
              {mode === 'extract'
                ? 'MP4 · MOV · AVI · MKV · WebM and more'
                : mode === 'rename'
                  ? 'Any images or videos'
                  : 'JPG · PNG · WebP · AVIF · GIF · TIFF'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full">
          <button
            onClick={handleBrowseFiles}
            className="flex-1 h-10 flex items-center justify-center gap-2 rounded-xl glass-light border border-white/10 hover:border-white/20 text-text text-[14px] font-medium transition-colors"
          >
            <Files size={16} strokeWidth={1.75} />
            Browse files
          </button>
          <button
            onClick={handleBrowseFolder}
            className="flex-1 h-10 flex items-center justify-center gap-2 rounded-xl glass-light border border-white/10 hover:border-white/20 text-text text-[14px] font-medium transition-colors"
          >
            <FolderOpen size={16} strokeWidth={1.75} />
            Browse folder
          </button>
        </div>
      </div>
    </div>
  )
}
