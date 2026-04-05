import React, { useState, useCallback } from 'react'
import { TitleBar } from './components/layout/TitleBar'
import { Sidebar } from './components/layout/Sidebar'
import { StatusBar } from './components/layout/StatusBar'
import { SettingsPanel } from './components/SettingsPanel'
import { HomeScreen } from './components/HomeScreen'
import { DropZone } from './components/DropZone'
import { FileQueue } from './components/FileQueue'
import { DownloadView } from './components/DownloadView'
import { SplashScreen } from './components/SplashScreen'
import { useAppStore } from './store/useAppStore'

export const App: React.FC = () => {
  const { files, mode } = useAppStore()
  const hasFiles   = files.length > 0
  const isHome     = mode === 'home'
  const isDownload = mode === 'download'
  const [showSplash, setShowSplash] = useState(true)
  const handleSplashDone = useCallback(() => setShowSplash(false), [])

  return (
    <div className="h-screen overflow-hidden text-text flex flex-col select-none">
      {showSplash && <SplashScreen onDone={handleSplashDone} />}
      <TitleBar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main
          className="flex-1 min-w-0 flex flex-col overflow-hidden"
          style={{ background: 'rgba(4, 6, 10, 0.48)', backdropFilter: 'blur(40px) saturate(1.8)', WebkitBackdropFilter: 'blur(40px) saturate(1.8)' }}
        >
          {isHome
            ? <HomeScreen />
            : isDownload
              ? <DownloadView />
              : hasFiles
                ? <FileQueue />
                : <DropZone />}
        </main>
        {/* Hide settings panel on Home only */}
        {!isHome && <SettingsPanel />}
      </div>
      <StatusBar />
    </div>
  )
}
