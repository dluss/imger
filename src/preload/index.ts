import { contextBridge, ipcRenderer, webUtils } from 'electron'

export interface ProgressEvent {
  index: number
  total: number
  file: string
  percent: number
}

export interface CompressOptions {
  quality?: number
  format?: string
}

export interface ResizeOptions {
  width?: number
  height?: number
  fit?: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  crop?: boolean
  format?: string
}

export interface FrameOptions {
  format?: 'png' | 'jpg'
  timestamp?: string
  quality?: number
}

const api = {
  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),

  // Dialogs
  selectFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectFolder'),
  selectFiles: (): Promise<string[]> => ipcRenderer.invoke('dialog:selectFiles'),
  selectOutputFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectOutputFolder'),

  // File system
  scanFolder: (folderPath: string): Promise<string[]> =>
    ipcRenderer.invoke('file:scanFolder', folderPath),
  getDefaultOutput: (): Promise<string> => ipcRenderer.invoke('file:getDefaultOutput'),
  isVideo: (filePath: string): Promise<boolean> => ipcRenderer.invoke('file:isVideo', filePath),
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),
  openOutputFolder: (folderPath: string): Promise<string> =>
    ipcRenderer.invoke('shell:openFolder', folderPath),

  // Image operations
  compressImages: (
    files: string[],
    opts: CompressOptions,
    outDir: string
  ): Promise<unknown[]> => ipcRenderer.invoke('image:compress', files, opts, outDir),

  resizeImages: (
    files: string[],
    opts: ResizeOptions,
    outDir: string
  ): Promise<unknown[]> => ipcRenderer.invoke('image:resize', files, opts, outDir),

  convertImages: (
    files: string[],
    targetFormat: string,
    outDir: string
  ): Promise<unknown[]> => ipcRenderer.invoke('image:convert', files, targetFormat, outDir),

  getImagePreview: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('image:preview', filePath),

  getImageMeta: (
    filePath: string
  ): Promise<{ width: number; height: number; format: string; size: number }> =>
    ipcRenderer.invoke('image:meta', filePath),

  // Video operations
  extractFrames: (
    files: string[],
    opts: FrameOptions,
    outDir: string
  ): Promise<unknown[]> => ipcRenderer.invoke('video:extractFrame', files, opts, outDir),

  getVideoThumbnail: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('video:thumbnail', filePath),
  getFileSize: (filePath: string): Promise<number> =>
    ipcRenderer.invoke('file:getSize', filePath),

  // Progress events
  onProgress: (callback: (event: ProgressEvent) => void): (() => void) => {
    const handler = (_e: Electron.IpcRendererEvent, data: ProgressEvent) => callback(data)
    ipcRenderer.on('progress', handler)
    return () => ipcRenderer.removeListener('progress', handler)
  },
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
