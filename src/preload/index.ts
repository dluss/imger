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
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<unknown[]> => ipcRenderer.invoke('image:compress', files, opts, outDir, perFileBasenames),

  resizeImages: (
    files: string[],
    opts: ResizeOptions,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<unknown[]> => ipcRenderer.invoke('image:resize', files, opts, outDir, perFileBasenames),

  convertImages: (
    files: string[],
    targetFormat: string,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<unknown[]> =>
    ipcRenderer.invoke(
      'image:convert',
      files,
      targetFormat,
      outDir,
      (perFileBasenames ?? []).map((b) => ({ outputBasename: b }))
    ),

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

  // Download operations
  detectPlatform: (url: string): Promise<string> =>
    ipcRenderer.invoke('download:detectPlatform', url),
  fetchVideoInfo: (url: string): Promise<{ title: string; thumbnail: string }> =>
    ipcRenderer.invoke('download:fetchTitle', url),
  startDownload: (
    id: string, url: string,
    opts: { quality: string; noWatermark: boolean; audioOnly: boolean; customFilename?: string },
    outDir: string
  ): Promise<{ outPath: string; title: string; error?: string }> =>
    ipcRenderer.invoke('download:start', id, url, opts, outDir),
  onDownloadProgress: (
    callback: (e: { id: string; percent: number; speed: string; eta: string }) => void
  ): (() => void) => {
    const handler = (_ev: Electron.IpcRendererEvent, data: { id: string; percent: number; speed: string; eta: string }) => callback(data)
    ipcRenderer.on('download:progress', handler)
    return () => ipcRenderer.removeListener('download:progress', handler)
  },
  onDownloadDone: (
    callback: (e: { id: string; outPath: string; title: string; error?: string }) => void
  ): (() => void) => {
    const handler = (_ev: Electron.IpcRendererEvent, data: { id: string; outPath: string; title: string; error?: string }) => callback(data)
    ipcRenderer.on('download:done', handler)
    return () => ipcRenderer.removeListener('download:done', handler)
  },

  // Metadata operations
  readExif: (filePath: string): Promise<{
    title: string; description: string; creator: string; copyright: string
    keywords: string; width: number; height: number; format: string; size: number
    dateTaken: string; gpsLat: number | null; gpsLon: number | null
    cameraMake: string; cameraModel: string
  }> => ipcRenderer.invoke('image:readExif', filePath),

  writeMetadata: (
    files: string[],
    opts: {
      title?: string; description?: string; creator?: string; copyright?: string
      keywords?: string; dateTaken?: string; latitude?: string; longitude?: string
      cameraMake?: string; cameraModel?: string
      format?: string; quality?: number; overwrite?: boolean; clearAll?: boolean
    },
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<unknown[]> =>
    ipcRenderer.invoke('image:writeMetadata', files, opts, outDir, perFileBasenames),

  getExifDate: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('image:exifDate', filePath),

  renameFiles: (
    jobs: { src: string; targetName: string }[],
    opts: { inPlace: boolean; outDir: string }
  ): Promise<{ src: string; outPath: string; error?: string; skipped?: boolean }[]> =>
    ipcRenderer.invoke('rename:files', jobs, opts),

  // Progress events
  onProgress: (callback: (event: ProgressEvent) => void): (() => void) => {
    const handler = (_e: Electron.IpcRendererEvent, data: ProgressEvent) => callback(data)
    ipcRenderer.on('progress', handler)
    return () => ipcRenderer.removeListener('progress', handler)
  },
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
