import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import './index.css'

// Declare window.api type
declare global {
  interface Window {
    api: {
      minimizeWindow: () => Promise<void>
      maximizeWindow: () => Promise<void>
      closeWindow: () => Promise<void>
      isMaximized: () => Promise<boolean>
      selectFolder: () => Promise<string | null>
      selectFiles: () => Promise<string[]>
      selectOutputFolder: () => Promise<string | null>
      scanFolder: (folderPath: string) => Promise<string[]>
      getDefaultOutput: () => Promise<string>
      isVideo: (filePath: string) => Promise<boolean>
      getPathForFile: (file: File) => string
      openOutputFolder: (folderPath: string) => Promise<string>
      compressImages: (files: string[], opts: Record<string, unknown>, outDir: string, perFileBasenames?: string[]) => Promise<unknown[]>
      resizeImages: (files: string[], opts: Record<string, unknown>, outDir: string, perFileBasenames?: string[]) => Promise<unknown[]>
      convertImages: (files: string[], targetFormat: string, outDir: string, perFileBasenames?: string[]) => Promise<unknown[]>
      getImagePreview: (filePath: string) => Promise<string>
      getImageMeta: (filePath: string) => Promise<{ width: number; height: number; format: string; size: number }>
      extractFrames: (files: string[], opts: Record<string, unknown>, outDir: string) => Promise<unknown[]>
      getVideoThumbnail: (filePath: string) => Promise<string>
      getFileSize: (filePath: string) => Promise<number>
      detectPlatform: (url: string) => Promise<string>
      fetchVideoTitle: (url: string) => Promise<string>
      startDownload: (id: string, url: string, opts: Record<string, unknown>, outDir: string) => Promise<{ outPath: string; title: string; error?: string }>
      onDownloadProgress: (cb: (e: { id: string; percent: number; speed: string; eta: string }) => void) => () => void
      onDownloadDone: (cb: (e: { id: string; outPath: string; title: string; error?: string }) => void) => () => void
      readExif: (filePath: string) => Promise<{
        title: string; description: string; creator: string; copyright: string
        keywords: string; width: number; height: number; format: string; size: number
        dateTaken: string; gpsLat: number | null; gpsLon: number | null
        cameraMake: string; cameraModel: string
      }>
      writeMetadata: (files: string[], opts: Record<string, unknown>, outDir: string, perFileBasenames?: string[]) => Promise<unknown[]>
      getExifDate: (filePath: string) => Promise<string>
      renameFiles: (
        jobs: { src: string; targetName: string }[],
        opts: { inPlace: boolean; outDir: string }
      ) => Promise<{ src: string; outPath: string; error?: string; skipped?: boolean }[]>
      onProgress: (callback: (event: { index: number; total: number; file: string; percent: number }) => void) => () => void
    }
  }
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
