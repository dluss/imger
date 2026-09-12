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
const PreferencesView = lazy(() => import('./components/PreferencesView').then((module) => ({ default: module.PreferencesView })))
const AboutView = lazy(() => import('./components/AboutView').then((module) => ({ default: module.AboutView })))

const ViewFallback = () => <div className="flex-1 flex items-center justify-center text-[13px] text-text-muted">Loading tool…</div>

export const App: React.FC = () => {
  const { files, mode } = useAppStore()
  const hasFiles   = files.length > 0
  const isHome     = mode === 'home'
  const isDownload = mode === 'download'
  const isSettings = mode === 'settings'
  const isAbout = mode === 'about'
  const isUtilityPage = isSettings || isAbout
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
              : isSettings
                ? <PreferencesView />
                : isAbout
                  ? <AboutView />
              : isDownload
                ? <DownloadView />
                : hasFiles
                  ? <FileQueue />
                  : <DropZone />}
          </Suspense>
        </main>
        {/* Tool options live beside workspaces; top-level utility pages use the full width. */}
        {!isHome && !isUtilityPage && <Suspense fallback={null}><SettingsPanel /></Suspense>}
      </div>
      {!isUtilityPage && <StatusBar />}
    </div>
  )
}
