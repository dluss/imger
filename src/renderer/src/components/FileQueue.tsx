import React, { useState, useRef, useCallback } from 'react'
import { Trash2, CheckCheck, Plus, Upload } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { FileQueueItem } from './FileQueueItem'
import { PreviewPanel } from './PreviewPanel'
import { createFileItem } from '../lib/utils'

export const FileQueue: React.FC = () => {
  const { files, clearFiles, addFiles, outputDir, setOutputDir, setSelectedFileId } = useAppStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const dragCounter = useRef(0)

  const selectedFile = files.find((f) => f.id === selectedId) ?? null
  const doneCount = files.filter((f) => f.status === 'done').length

  const processDroppedPaths = useCallback(async (paths: string[]) => {
    const dir = outputDir
    if (!dir) return  // must choose output folder first
    const items = await Promise.all(
      paths.map(async (p) => {
        const item = createFileItem(p)
        if (!item.isVideo) {
          try {
            item.preview = await window.api.getImagePreview(p)
            const meta = await window.api.getImageMeta(p)
            item.size = meta.size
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
  }, [addFiles, outputDir, setOutputDir])

  const handleAddMore = async () => {
    if (!outputDir) {
      const dir = await window.api.selectOutputFolder()
      if (!dir) return
      setOutputDir(dir)
    }
    const paths = await window.api.selectFiles()
    if (paths.length === 0) return
    await processDroppedPaths(paths)
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    dragCounter.current++
    if (e.dataTransfer.types.includes('Files')) {
      setIsDragOver(true)
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    dragCounter.current--
    if (dragCounter.current === 0) {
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
    const droppedFiles = Array.from(e.dataTransfer.files || [])
    if (droppedFiles.length === 0) return
    const paths = droppedFiles
      .map((file) => {
        const nativePath = window.api.getPathForFile(file)
        return nativePath || (file as File & { path?: string }).path || ''
      })
      .filter((p) => Boolean(p) && !p.startsWith('./'))
    if (paths.length > 0) await processDroppedPaths(paths)
  }

  return (
    <div
      className="flex flex-col flex-1 min-h-0 h-full relative"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Header */}
      <div className="glass flex items-center justify-between px-5 py-3 border-b flex-shrink-0">
        <span className="text-[14px] text-text font-medium">
          {files.length} file{files.length !== 1 ? 's' : ''}
          {doneCount > 0 && (
            <span className="ml-3 text-success text-[13px] font-medium inline-flex items-center gap-1.5">
              <CheckCheck size={13} />
              {doneCount} done
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleAddMore}
            className="flex items-center gap-1.5 h-8 px-3 rounded-md border border-white/10 bg-white/6 text-[13px] text-text-muted hover:text-text hover:bg-white/10 hover:border-white/18 transition-colors"
          >
            <Plus size={13} />
            Add more
          </button>
          <button
            onClick={clearFiles}
            className="flex items-center gap-1.5 h-8 px-3 rounded-md border border-white/10 bg-white/6 text-[13px] text-text-muted hover:text-danger hover:border-danger/30 hover:bg-danger/10 transition-colors"
          >
            <Trash2 size={13} />
            Clear all
          </button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        {/* File grid */}
        <div className="flex-1 overflow-y-auto p-5 min-w-0">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
            {files.map((file) => (
              <FileQueueItem
                key={file.id}
                file={file}
                isSelected={file.id === selectedId}
                onClick={() => {
                  const next = file.id === selectedId ? null : file.id
                  setSelectedId(next)
                  setSelectedFileId(next)
                }}
              />
            ))}
          </div>
        </div>

        {selectedFile && (
          <PreviewPanel file={selectedFile} onClose={() => { setSelectedId(null); setSelectedFileId(null) }} />
        )}
      </div>

      {/* Drag-over overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center pointer-events-none"
          style={{
            background: 'rgba(59, 130, 246, 0.08)',
            backdropFilter: 'blur(2px)',
            border: '2px dashed rgba(59, 130, 246, 0.5)',
            borderRadius: 0,
          }}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="w-16 h-16 rounded-2xl bg-accent/20 flex items-center justify-center">
              <Upload size={28} className="text-accent" strokeWidth={1.5} />
            </div>
            <p className="text-[15px] font-semibold text-accent">Drop to add files</p>
          </div>
        </div>
      )}
    </div>
  )
}
