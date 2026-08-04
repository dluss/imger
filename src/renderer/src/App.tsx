import React, { Suspense, lazy, useState, useCallback } from 'react'
import { TitleBar } from './components/layout/TitleBar'
import { Sidebar } from './components/layout/Sidebar'
import { StatusBar } from './components/layout/StatusBar'
import { HomeScreen } from './components/HomeScreen'
import { DropZone } from './components/DropZone'
import { SplashScreen } from './components/SplashScreen'
import { useAppStore } from './store/useAppStore'

const SettingsPanel = lazy(() => import('./components/SettingsPanel').then((module) => ({ default: module.SettingsPanel })))
const FileQueue = lazy(() => import('./components/FileQueue').then((module) => ({ default: module.FileQueue })))
const DownloadView = lazy(() => import('./components/DownloadView').then((module) => ({ default: module.DownloadView })))

const ViewFallback = () => <div className="flex-1 flex items-center justify-center text-[13px] text-text-muted">Loading tool…</div>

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
        <main className="workspace-surface flex-1 min-w-0 flex flex-col overflow-hidden">
          <Suspense fallback={<ViewFallback />}>
            {isHome
              ? <HomeScreen />
              : isDownload
                ? <DownloadView />
                : hasFiles
                  ? <FileQueue />
                  : <DropZone />}
          </Suspense>
        </main>
        {/* Hide settings panel on Home only */}
        {!isHome && <Suspense fallback={null}><SettingsPanel /></Suspense>}
      </div>
      <StatusBar />
    </div>
  )
}
