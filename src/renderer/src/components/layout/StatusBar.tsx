import React from 'react'
import { FolderOpen, FolderSearch, Play, Loader2, ChevronRight } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { formatBytes } from '../../lib/utils'
import { useProcessing } from '../../hooks/useProcessing'
import { parseTimecode } from '../../lib/timecode'

export const StatusBar: React.FC = () => {
  const { files, outputDir, isProcessing, progress, progressLabel, setOutputDir, mode: currentMode, renameSettings, extractSettings } = useAppStore()
  const { process } = useProcessing()

  const imageFiles = files.filter((f) => !f.isVideo)
  const videoFiles = files.filter((f) => f.isVideo)
  const totalSize = files.reduce((acc, f) => acc + (f.size || 0), 0)

  const handlePickOutput = async () => {
    const dir = await window.api.selectOutputFolder()
    if (dir) setOutputDir(dir)
  }

  const fileLabel = [
    imageFiles.length > 0 && `${imageFiles.length} image${imageFiles.length !== 1 ? 's' : ''}`,
    videoFiles.length > 0 && `${videoFiles.length} video${videoFiles.length !== 1 ? 's' : ''}`,
  ]
    .filter(Boolean)
    .join(', ')

  const mode = currentMode
  const renameInPlace = mode === 'rename' && renameSettings.target === 'inPlace'
  const extractTimestamp = parseTimecode(extractSettings.timestamp)
  const shortestVideo = Math.min(...videoFiles.map((file) => file.duration ?? Number.POSITIVE_INFINITY))
  const extractTimestampValid = mode !== 'extract' || (
    extractTimestamp !== null &&
    (shortestVideo === Number.POSITIVE_INFINITY || extractTimestamp <= shortestVideo)
  )
  const canProcess = files.length > 0 && !isProcessing && mode !== 'home' && extractTimestampValid && (renameInPlace || !!outputDir)
  const actionLabel = mode === 'remove-bg' ? 'Remove BG' : mode === 'extract' ? 'Extract frames' : 'Process'

  return (
    <div className="glass flex items-center gap-3 px-4 border-t flex-shrink-0" style={{ height: 52 }}>
      {outputDir ? (
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            onClick={handlePickOutput}
            className="flex items-center gap-2 text-[13px] min-w-0 flex-1 rounded-md h-8 px-3 text-text-muted hover:text-text hover:bg-white/6 transition-colors"
            title="Change output folder"
          >
            <FolderOpen size={14} className="flex-shrink-0" />
            <span className="truncate font-mono text-[12px]">{outputDir}</span>
          </button>
          <button
            onClick={() => window.api.openOutputFolder(outputDir)}
            className="h-8 w-8 flex items-center justify-center rounded-md text-text-muted hover:text-text hover:bg-white/8 transition-colors flex-shrink-0"
            title="Open output folder"
          >
            <FolderSearch size={14} />
          </button>
        </div>
      ) : (
        <button
          onClick={handlePickOutput}
          className="flex items-center gap-2 text-[13px] min-w-0 flex-1 rounded-md h-8 px-3 text-accent bg-accent-subtle hover:bg-accent/18 transition-colors"
        >
          <FolderOpen size={14} className="flex-shrink-0" />
          <span className="truncate font-mono text-[12px]">Click to choose output folder</span>
          <ChevronRight size={13} className="flex-shrink-0 ml-auto" />
        </button>
      )}

      {files.length > 0 && (
        <span className="text-[12px] text-text-muted flex-shrink-0 tabular-nums">
          {fileLabel}
          {totalSize > 0 && <span className="text-text-subtle"> - {formatBytes(totalSize)}</span>}
        </span>
      )}

      {isProcessing && (
        <div className="flex items-center gap-2 flex-shrink-0">
          <div className="w-28 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-[12px] text-text-muted tabular-nums w-8">{progress}%</span>
        </div>
      )}

      <button
        onClick={process}
        disabled={!canProcess}
        className={[
          'flex-shrink-0 h-8 px-4 rounded-[10px] text-[13px] font-semibold flex items-center gap-2 transition-colors',
          canProcess
            ? 'primary-action-surface'
            : 'bg-white/8 text-text-subtle cursor-not-allowed',
        ].join(' ')}
      >
        {isProcessing ? (
          <Loader2 size={13} className="animate-spin" />
        ) : (
          <Play size={12} className="fill-current" />
        )}
        {isProcessing
          ? progressLabel || 'Processing…'
          : files.length > 0
            ? `${actionLabel} ${files.length}`
            : actionLabel}
      </button>
    </div>
  )
}
