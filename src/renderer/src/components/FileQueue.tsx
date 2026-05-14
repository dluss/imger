import React, { useState, useRef, useCallback } from 'react'
import { Trash2, CheckCheck, Plus, Upload, AlertTriangle } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { FileQueueItem } from './FileQueueItem'
import { PreviewPanel } from './PreviewPanel'
import { cn, createFileItem, isVideoFile } from '../lib/utils'

export const FileQueue: React.FC = () => {
  const { files, clearFiles, addFiles, outputDir, setOutputDir, setSelectedFileId, mode } = useAppStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [nameFilter, setNameFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sizeSort, setSizeSort] = useState<'none' | 'asc' | 'desc'>('none')
  const dragCounter = useRef(0)

  const uniqueExts = [...new Set(files.map((f) => f.ext))].sort()

  const filteredFiles = (() => {
    const filtered = files.filter((f) => {
      if (nameFilter && !f.name.toLowerCase().includes(nameFilter.toLowerCase())) return false
      if (typeFilter !== 'all' && f.ext !== typeFilter) return false
      return true
    })
    if (sizeSort === 'asc') return [...filtered].sort((a, b) => a.size - b.size)
    if (sizeSort === 'desc') return [...filtered].sort((a, b) => b.size - a.size)
    return filtered
  })()

  const hasActiveFilter = nameFilter !== '' || typeFilter !== 'all' || sizeSort !== 'none'
  const selectedFile = files.find((f) => f.id === selectedId) ?? null
  const doneCount = files.filter((f) => f.status === 'done').length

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

  const processDroppedPaths = useCallback(async (paths: string[]) => {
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
  }, [addFiles])

  const handleAddMore = async () => {
    const paths = await window.api.selectFiles()
    if (paths.length === 0) return
    await processDroppedPaths(paths)
  }

  const handlePickOutput = async () => {
    const dir = await window.api.selectOutputFolder()
    if (dir) setOutputDir(dir)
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
    const rawPaths = droppedFiles
      .map((file) => {
        const nativePath = window.api.getPathForFile(file)
        return nativePath || (file as File & { path?: string }).path || ''
      })
      .filter((p) => Boolean(p) && !p.startsWith('./'))
    const paths = filterPathsByMode(rawPaths)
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
        <span className="text-[14px] text-text font-medium flex items-center gap-3">
          <span>
            {hasActiveFilter
              ? `${filteredFiles.length} of ${files.length} files`
              : `${files.length} file${files.length !== 1 ? 's' : ''}`}
          </span>
          {doneCount > 0 && (
            <span className="text-success text-[13px] font-medium inline-flex items-center gap-1.5">
              <CheckCheck size={13} />
              {doneCount} done
            </span>
          )}
          {!outputDir && mode !== 'rename' && (
            <button
              onClick={handlePickOutput}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-warning bg-warning/10 hover:bg-warning/16 border border-warning/30 px-2 py-1 rounded-md transition-colors"
              title="Pick an output folder before processing"
            >
              <AlertTriangle size={11} />
              Pick output folder
            </button>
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

      {/* Filter bar */}
      {files.length > 1 && (
        <div className="glass flex items-center gap-2 px-5 py-2 border-b flex-shrink-0">
          <input
            type="text"
            placeholder="Filter by name…"
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
            className="glass-input h-8 px-3 rounded-md text-[12px] text-text border flex-1 min-w-0"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="glass-input h-8 px-2 rounded-md text-[12px] border cursor-pointer flex-shrink-0"
            style={{ width: 100 }}
          >
            <option value="all">All types</option>
            {uniqueExts.map((ext) => (
              <option key={ext} value={ext}>.{ext}</option>
            ))}
          </select>
          <select
            value={sizeSort}
            onChange={(e) => setSizeSort(e.target.value as 'none' | 'asc' | 'desc')}
            className="glass-input h-8 px-2 rounded-md text-[12px] border cursor-pointer flex-shrink-0"
            style={{ width: 128 }}
          >
            <option value="none">Sort by size</option>
            <option value="asc">Smallest first</option>
            <option value="desc">Biggest first</option>
          </select>
          <button
            onClick={() => { setNameFilter(''); setTypeFilter('all'); setSizeSort('none') }}
            className={cn(
              'h-8 px-3 text-[12px] text-text-muted hover:text-text hover:bg-white/8 transition-colors rounded-md flex-shrink-0',
              !hasActiveFilter && 'invisible pointer-events-none'
            )}
          >
            Clear
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* File grid */}
        <div className="flex-1 overflow-y-auto scroll-stable p-5 min-w-0">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">
            {filteredFiles.map((file) => (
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
