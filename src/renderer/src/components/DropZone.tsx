import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  Files,
  Film,
  FolderOpen,
  Image as ImageIcon,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { isImageFile, isVideoFile } from '../lib/utils'
import { addAndInspectFiles } from '../lib/fileInspection'
import { useAppStore } from '../store/useAppStore'

export const DropZone: React.FC = () => {
  const addFiles = useAppStore((state) => state.addFiles)
  const updateFile = useAppStore((state) => state.updateFile)
  const mode = useAppStore((state) => state.mode)
  const [isDragOver, setIsDragOver] = useState(false)
  const [notice, setNotice] = useState('')
  const dragCounter = useRef(0)

  useEffect(() => {
    const reset = (event?: Event) => {
      event?.preventDefault()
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
      if (mode === 'extract') return paths.filter((path) => isVideoFile(path))
      if (mode !== 'home' && mode !== 'download' && mode !== 'rename') {
        return paths.filter((path) => isImageFile(path))
      }
      return paths.filter((path) => isImageFile(path) || isVideoFile(path))
    },
    [mode]
  )

  const processDroppedPaths = useCallback(
    async (paths: string[]) => {
      setNotice('')
      await addAndInspectFiles(paths, addFiles, updateFile)
    },
    [addFiles, updateFile]
  )

  const resolveNativePaths = useCallback((files: File[]) => files
    .map((file) => {
      const nativePath = window.api.getPathForFile(file)
      return nativePath || (file as File & { path?: string }).path || ''
    })
    .filter((path) => Boolean(path) && !path.startsWith('./')), [])

  const unsupportedMessage = mode === 'extract'
    ? 'No supported video files were found.'
    : 'No supported image files were found.'

  const handleDragEnter = (event: React.DragEvent) => {
    event.preventDefault()
    if (!event.dataTransfer.types.includes('Files')) return
    dragCounter.current += 1
    setNotice('')
    setIsDragOver(true)
  }

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault()
    dragCounter.current -= 1
    if (dragCounter.current <= 0) {
      dragCounter.current = 0
      setIsDragOver(false)
    }
  }

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = async (event: React.DragEvent) => {
    event.preventDefault()
    dragCounter.current = 0
    setIsDragOver(false)
    const files = Array.from(event.dataTransfer.files || [])
    if (files.length === 0) return
    const paths = filterPathsByMode(resolveNativePaths(files))
    if (paths.length > 0) await processDroppedPaths(paths)
    else setNotice(unsupportedMessage)
  }

  const handleBrowseFolder = async () => {
    const folder = await window.api.selectFolder()
    if (!folder) return
    const scanned = filterPathsByMode(await window.api.scanFolder(folder))
    if (scanned.length > 0) await processDroppedPaths(scanned)
    else setNotice(mode === 'extract' ? 'This folder has no supported videos.' : 'This folder has no supported images.')
  }

  const handleBrowseFiles = async () => {
    const picked = await window.api.selectFiles()
    if (picked.length === 0) return
    const supported = filterPathsByMode(picked)
    if (supported.length > 0) await processDroppedPaths(supported)
    else setNotice(mode === 'extract' ? 'Choose a supported video file.' : 'Choose a supported image file.')
  }

  const title = isDragOver
    ? 'Release to add media'
    : mode === 'extract'
      ? 'Choose a video frame'
      : mode === 'remove-bg'
        ? 'Drop in a difficult cutout'
      : mode === 'rename'
        ? 'Bring your files in'
        : 'Bring your images in'
  const description = mode === 'extract'
    ? 'Drop videos here, then scrub to the exact frame you want to export.'
    : mode === 'remove-bg'
      ? 'Hair, fur, glass, and soft shadows are handled locally with a precision AI matte.'
    : mode === 'rename'
      ? 'Drop images or videos here to organize and rename them in one pass.'
      : 'Drop images here to compress, resize, convert, or prepare them for export.'
  const formats = mode === 'extract'
    ? 'MP4 · MOV · AVI · MKV · WEBM'
    : mode === 'rename'
      ? 'IMAGES · VIDEO'
      : 'JPG · PNG · HEIC · WEBP · AVIF'

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className="flex h-full flex-1 flex-col items-center justify-center px-6 py-8"
    >
      <div className="w-full max-w-[540px]">
        <section className="dropzone-shell" data-dragging={isDragOver} aria-labelledby="dropzone-title">
          <div className="dropzone-media-stack" aria-hidden="true">
            <span className="dropzone-media-card dropzone-media-card--left">
              <ImageIcon size={20} strokeWidth={1.5} />
            </span>
            <span className="dropzone-media-card dropzone-media-card--right">
              <Film size={20} strokeWidth={1.5} />
            </span>
            <span className="dropzone-media-card dropzone-media-card--front">
              <Upload size={27} strokeWidth={1.55} />
            </span>
          </div>

          <div className="mt-7 text-center">
            <div className="mb-3 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-muted/70">
              <ShieldCheck size={12} strokeWidth={1.7} />
              Processed locally
            </div>
            <h2 id="dropzone-title" className="text-[21px] font-semibold tracking-[-0.035em] text-text">
              {title}
            </h2>
            <p className="mx-auto mt-2 max-w-[390px] text-[13px] leading-relaxed text-text-muted">
              {description}
            </p>
          </div>

          <div className="mt-6 flex w-full items-center justify-center gap-2.5">
            <button onClick={handleBrowseFiles} className="dropzone-primary-action primary-action-surface">
              <Files size={16} strokeWidth={1.75} />
              Browse files
              <ArrowUpRight size={14} strokeWidth={1.7} className="text-accent-ink/55" />
            </button>
            <button onClick={handleBrowseFolder} className="dropzone-secondary-action">
              <FolderOpen size={16} strokeWidth={1.75} />
              Browse folder
            </button>
          </div>

          <div className="dropzone-format-row">
            <span>Drop anywhere in this panel</span>
            <span>{formats}</span>
          </div>
        </section>

        {notice && (
          <div className="mt-3 flex items-center justify-center gap-2 text-[12px] text-warning" role="status" aria-live="polite">
            <AlertCircle size={14} strokeWidth={1.7} />
            {notice}
          </div>
        )}
      </div>
    </div>
  )
}
