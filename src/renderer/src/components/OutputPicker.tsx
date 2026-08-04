import React from 'react'
import { FolderOpen } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

export const OutputPicker: React.FC = () => {
  const { outputDir, setOutputDir } = useAppStore()

  const handlePick = async () => {
    const dir = await window.api.selectOutputFolder()
    if (dir) setOutputDir(dir)
  }

  return (
    <div className="flex items-center gap-2 px-4 py-2 border-t border-border/10 bg-surface-1">
      <FolderOpen size={14} className="text-accent flex-shrink-0" />
      <span className="text-xs text-muted flex-shrink-0">Output:</span>
      <button
        onClick={handlePick}
        className="flex-1 text-left text-xs text-text truncate hover:text-accent transition-colors font-mono"
        title={outputDir || 'Click to select output folder'}
      >
        {outputDir || 'Select output folder…'}
      </button>
    </div>
  )
}
