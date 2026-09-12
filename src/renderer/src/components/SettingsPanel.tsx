import React from 'react'
import { useAppStore } from '../store/useAppStore'
import { CompressPanel } from './panels/CompressPanel'
import { ResizePanel } from './panels/ResizePanel'
import { ConvertPanel } from './panels/ConvertPanel'
import { ExtractPanel } from './panels/ExtractPanel'
import { PresetsPanel } from './panels/PresetsPanel'
import { MetadataPanel } from './panels/MetadataPanel'
import { DownloadPanel } from './panels/DownloadPanel'
import { RenamePanel } from './panels/RenamePanel'
import { RemoveBackgroundPanel } from './panels/RemoveBackgroundPanel'

export const SettingsPanel: React.FC = () => {
  const { mode } = useAppStore()

  return (
    <aside className="glass w-72 border-l flex-shrink-0 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto scroll-stable p-5">
        {mode === 'compress' && <CompressPanel />}
        {mode === 'remove-bg' && <RemoveBackgroundPanel />}
        {mode === 'resize' && <ResizePanel />}
        {mode === 'convert' && <ConvertPanel />}
        {mode === 'extract' && <ExtractPanel />}
        {mode === 'presets' && <PresetsPanel />}
        {mode === 'metadata' && <MetadataPanel />}
        {mode === 'rename' && <RenamePanel />}
        {mode === 'download' && <DownloadPanel />}
      </div>
    </aside>
  )
}
