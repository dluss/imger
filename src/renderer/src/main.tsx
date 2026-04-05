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
      compressImages: (files: string[], opts: Record<string, unknown>, outDir: string) => Promise<unknown[]>
      resizeImages: (files: string[], opts: Record<string, unknown>, outDir: string) => Promise<unknown[]>
      convertImages: (files: string[], targetFormat: string, outDir: string) => Promise<unknown[]>
      getImagePreview: (filePath: string) => Promise<string>
      getImageMeta: (filePath: string) => Promise<{ width: number; height: number; format: string; size: number }>
      extractFrames: (files: string[], opts: Record<string, unknown>, outDir: string) => Promise<unknown[]>
      getVideoThumbnail: (filePath: string) => Promise<string>
      getFileSize: (filePath: string) => Promise<number>
      onProgress: (callback: (event: { index: number; total: number; file: string; percent: number }) => void) => () => void
    }
  }
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
