import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  DownloadCookieSource,
  AppInfo,
  DownloadInfo,
  DownloadOptions,
  DownloadPlatform,
  DownloadProgressEvent,
  DownloadResult,
  DownloaderStatus,
  ExifData,
  FileInspection,
  FrameOptions,
  ImgerApi,
  JobResult,
  ProgressEvent,
  BackgroundProgressEvent,
  BackgroundRemovalOptions,
} from '../shared/api'

const api: ImgerApi = {
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke('app:info'),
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
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url),
  inspectFile: (filePath: string): Promise<FileInspection> =>
    ipcRenderer.invoke('file:inspect', filePath),

  // Image operations
  compressImages: (
    files: string[],
    opts: Record<string, unknown>,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<JobResult[]> => ipcRenderer.invoke('image:compress', files, opts, outDir, perFileBasenames),

  resizeImages: (
    files: string[],
    opts: Record<string, unknown>,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<JobResult[]> => ipcRenderer.invoke('image:resize', files, opts, outDir, perFileBasenames),

  convertImages: (
    files: string[],
    targetFormat: string,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<JobResult[]> =>
    ipcRenderer.invoke(
      'image:convert',
      files,
      targetFormat,
      outDir,
      (perFileBasenames ?? []).map((b) => ({ outputBasename: b }))
    ),

  removeBackgrounds: (
    files: string[],
    opts: BackgroundRemovalOptions,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<JobResult[]> =>
    ipcRenderer.invoke('image:removeBackground', files, opts, outDir, perFileBasenames),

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
  ): Promise<JobResult[]> => ipcRenderer.invoke('video:extractFrame', files, opts, outDir),

  getVideoThumbnail: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('video:thumbnail', filePath),
  getVideoFramePreview: (filePath: string, timestamp: string): Promise<string> =>
    ipcRenderer.invoke('video:framePreview', filePath, timestamp),
  getFileSize: (filePath: string): Promise<number> =>
    ipcRenderer.invoke('file:getSize', filePath),

  // Download operations
  detectPlatform: (url: string): Promise<DownloadPlatform> =>
    ipcRenderer.invoke('download:detectPlatform', url),
  fetchVideoInfo: (url: string, cookieSource: DownloadCookieSource = 'none'): Promise<DownloadInfo> =>
    ipcRenderer.invoke('download:fetchInfo', url, cookieSource),
  getDownloaderStatus: (): Promise<DownloaderStatus> =>
    ipcRenderer.invoke('download:status'),
  updateDownloader: (): Promise<DownloaderStatus> =>
    ipcRenderer.invoke('download:update'),
  startDownload: (
    id: string, url: string,
    opts: DownloadOptions,
    outDir: string
  ): Promise<DownloadResult> =>
    ipcRenderer.invoke('download:start', id, url, opts, outDir),
  cancelDownload: (id: string): Promise<boolean> =>
    ipcRenderer.invoke('download:cancel', id),
  onDownloadProgress: (
    callback: (e: DownloadProgressEvent) => void
  ): (() => void) => {
    const handler = (_ev: Electron.IpcRendererEvent, data: DownloadProgressEvent) => callback(data)
    ipcRenderer.on('download:progress', handler)
    return () => ipcRenderer.removeListener('download:progress', handler)
  },
  onDownloadDone: (
    callback: (e: DownloadResult & { id: string }) => void
  ): (() => void) => {
    const handler = (_ev: Electron.IpcRendererEvent, data: DownloadResult & { id: string }) => callback(data)
    ipcRenderer.on('download:done', handler)
    return () => ipcRenderer.removeListener('download:done', handler)
  },

  // Metadata operations
  readExif: (filePath: string): Promise<ExifData> => ipcRenderer.invoke('image:readExif', filePath),

  writeMetadata: (
    files: string[],
    opts: Record<string, unknown>,
    outDir: string,
    perFileBasenames?: string[]
  ): Promise<JobResult[]> =>
    ipcRenderer.invoke('image:writeMetadata', files, opts, outDir, perFileBasenames),

  getExifDate: (filePath: string): Promise<string> =>
    ipcRenderer.invoke('image:exifDate', filePath),

  renameFiles: (
    jobs: { src: string; targetName: string }[],
    opts: { inPlace: boolean; outDir: string }
  ): Promise<JobResult[]> =>
    ipcRenderer.invoke('rename:files', jobs, opts),

  // Progress events
  onProgress: (callback: (event: ProgressEvent) => void): (() => void) => {
    const handler = (_e: Electron.IpcRendererEvent, data: ProgressEvent) => callback(data)
    ipcRenderer.on('progress', handler)
    return () => ipcRenderer.removeListener('progress', handler)
  },
  onBackgroundProgress: (callback: (event: BackgroundProgressEvent) => void): (() => void) => {
    const handler = (_e: Electron.IpcRendererEvent, data: BackgroundProgressEvent) => callback(data)
    ipcRenderer.on('background:progress', handler)
    return () => ipcRenderer.removeListener('background:progress', handler)
  },
}

contextBridge.exposeInMainWorld('api', api)

export type Api = ImgerApi
