import React, { useState, useRef, useCallback, useEffect } from 'react'
import { Trash2, CheckCheck, Plus, Upload, AlertTriangle } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { FileQueueItem } from './FileQueueItem'
import { PreviewPanel } from './PreviewPanel'
import { cn, isVideoFile } from '../lib/utils'
import { addAndInspectFiles } from '../lib/fileInspection'
import { parseTimecode } from '../lib/timecode'

export const FileQueue: React.FC = () => {
  const files = useAppStore((state) => state.files)
  const clearFiles = useAppStore((state) => state.clearFiles)
  const addFiles = useAppStore((state) => state.addFiles)
  const updateFile = useAppStore((state) => state.updateFile)
  const outputDir = useAppStore((state) => state.outputDir)
  const setOutputDir = useAppStore((state) => state.setOutputDir)
  const setSelectedFileId = useAppStore((state) => state.setSelectedFileId)
  const mode = useAppStore((state) => state.mode)
  const extractTimestamp = useAppStore((state) => state.extractSettings.timestamp)
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    mode === 'extract' ? files[0]?.id ?? null : null
  )
  const [isDragOver, setIsDragOver] = useState(false)
  const [nameFilter, setNameFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [sizeSort, setSizeSort] = useState<'none' | 'asc' | 'desc'>('none')
  const dragCounter = useRef(0)
  const framePreviewRequest = useRef(0)
  const videoFileKey = files
    .filter((file) => file.isVideo)
    .map((file) => `${file.id}:${file.path}:${file.duration ?? ''}`)
    .join('|')

  useEffect(() => {
    if (mode !== 'extract') return
    const seconds = parseTimecode(extractTimestamp)
    if (seconds === null) return

    const requestId = ++framePreviewRequest.current
    const timer = window.setTimeout(async () => {
      const targets = files.filter((file) =>
        file.isVideo && (!file.duration || seconds <= file.duration)
      )
      targets.forEach((file) => updateFile(file.id, {
        framePreviewLoading: true,
        framePreviewError: undefined,
      }))

      const results = await Promise.all(targets.map(async (file) => ({
        id: file.id,
        preview: await window.api.getVideoFramePreview(file.path, extractTimestamp).catch(() => ''),
      })))
      if (framePreviewRequest.current !== requestId) return

      results.forEach(({ id, preview }) => updateFile(id, preview
        ? {
            framePreview: preview,
            framePreviewTimestamp: extractTimestamp,
            framePreviewLoading: false,
            framePreviewError: undefined,
          }
        : {
            framePreviewLoading: false,
            framePreviewError: 'No frame is available at this position.',
          }))
    }, 260)

    return () => {
      window.clearTimeout(timer)
      if (framePreviewRequest.current === requestId) framePreviewRequest.current += 1
    }
  }, [mode, extractTimestamp, videoFileKey, updateFile])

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
    await addAndInspectFiles(paths, addFiles, updateFile)
  }, [addFiles, updateFile])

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
            background: 'rgba(255, 255, 255, 0.06)',
            backdropFilter: 'blur(2px)',
            border: '2px dashed rgba(236, 236, 233, 0.42)',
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
