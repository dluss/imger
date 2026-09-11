export type DownloadQuality = 'best' | '1080p' | '720p' | '480p' | '360p' | 'audio'
export type DownloadPlatform = 'youtube' | 'tiktok' | 'instagram' | 'other'
export type DownloadCookieSource = 'none' | 'chrome' | 'edge' | 'firefox'
export type DownloadProgressPhase = 'media' | 'video' | 'audio' | 'processing'
export type DownloadErrorCode =
  | 'invalid_url'
  | 'authentication_required'
  | 'rate_limited'
  | 'unsupported_url'
  | 'format_unavailable'
  | 'network'
  | 'tool_unavailable'
  | 'postprocess_failed'
  | 'cancelled'
  | 'unknown'

export interface DownloadOptions {
  quality: DownloadQuality
  noWatermark: boolean
  audioOnly: boolean
  customFilename?: string
  cookieSource: DownloadCookieSource
}

export interface DownloadInfo {
  title: string
  thumbnail: string
  platform: DownloadPlatform
  extractor?: string
}

export interface DownloadError {
  code: DownloadErrorCode
  message: string
  detail?: string
  retryable: boolean
}

export interface DownloadResult {
  outPath: string
  title: string
  error?: DownloadError
}

export interface DownloaderStatus {
  state: 'missing' | 'ready' | 'updating' | 'error'
  version: string
  channel: 'nightly'
  lastCheckedAt?: number
  warning?: string
}

export interface DownloadProgressEvent {
  id: string
  percent: number
  speed: string
  eta: string
  phase: DownloadProgressPhase
}

export interface ProgressEvent {
  index: number
  total: number
  file: string
  percent: number
}

export interface FrameOptions {
  format?: 'png' | 'jpg'
  timestamp?: string
  quality?: number
}

export interface BackgroundRemovalOptions {
  model?: 'small' | 'medium'
  edge?: 'detail' | 'balanced' | 'crisp'
  preserveShadows?: boolean
  outputBasename?: string
}

export interface BackgroundProgressEvent {
  phase: 'model' | 'cutout' | 'refine' | 'encode'
  percent: number
  file: string
}

export interface FileInspection {
  path: string
  isVideo: boolean
  size: number
  width?: number
  height?: number
  duration?: number
  format?: string
  preview: string
  error?: string
}

export interface ImageMeta {
  width: number
  height: number
  format: string
  size: number
}

export interface AppInfo {
  version: string
  electron: string
  chromium: string
  node: string
  platform: NodeJS.Platform
  arch: string
}

export interface ExifData {
  title: string
  description: string
  creator: string
  copyright: string
  keywords: string
  width: number
  height: number
  format: string
  size: number
  dateTaken: string
  gpsLat: number | null
  gpsLon: number | null
  cameraMake: string
  cameraModel: string
}

export interface JobResult {
  src: string
  outPath: string
  originalSize?: number
  outputSize?: number
  error?: string
  skipped?: boolean
}

export interface ImgerApi {
  getAppInfo(): Promise<AppInfo>
  minimizeWindow(): Promise<void>
  maximizeWindow(): Promise<void>
  closeWindow(): Promise<void>
  isMaximized(): Promise<boolean>
  selectFolder(): Promise<string | null>
  selectFiles(): Promise<string[]>
  selectOutputFolder(): Promise<string | null>
  scanFolder(folderPath: string): Promise<string[]>
  getDefaultOutput(): Promise<string>
  isVideo(filePath: string): Promise<boolean>
  getPathForFile(file: File): string
  openOutputFolder(folderPath: string): Promise<string>
  openExternal(url: string): Promise<void>
  inspectFile(filePath: string): Promise<FileInspection>
  compressImages(files: string[], opts: Record<string, unknown>, outDir: string, perFileBasenames?: string[]): Promise<JobResult[]>
  resizeImages(files: string[], opts: Record<string, unknown>, outDir: string, perFileBasenames?: string[]): Promise<JobResult[]>
  convertImages(files: string[], targetFormat: string, outDir: string, perFileBasenames?: string[]): Promise<JobResult[]>
  removeBackgrounds(files: string[], opts: BackgroundRemovalOptions, outDir: string, perFileBasenames?: string[]): Promise<JobResult[]>
  getImagePreview(filePath: string): Promise<string>
  getImageMeta(filePath: string): Promise<ImageMeta>
  extractFrames(files: string[], opts: FrameOptions, outDir: string): Promise<JobResult[]>
  getVideoThumbnail(filePath: string): Promise<string>
  getVideoFramePreview(filePath: string, timestamp: string): Promise<string>
  getFileSize(filePath: string): Promise<number>
  detectPlatform(url: string): Promise<DownloadPlatform>
  fetchVideoInfo(url: string, cookieSource?: DownloadCookieSource): Promise<DownloadInfo>
  getDownloaderStatus(): Promise<DownloaderStatus>
  updateDownloader(): Promise<DownloaderStatus>
  startDownload(id: string, url: string, opts: DownloadOptions, outDir: string): Promise<DownloadResult>
  cancelDownload(id: string): Promise<boolean>
  onDownloadProgress(callback: (event: DownloadProgressEvent) => void): () => void
  onDownloadDone(callback: (event: DownloadResult & { id: string }) => void): () => void
  readExif(filePath: string): Promise<ExifData>
  writeMetadata(files: string[], opts: Record<string, unknown>, outDir: string, perFileBasenames?: string[]): Promise<JobResult[]>
  getExifDate(filePath: string): Promise<string>
  renameFiles(jobs: { src: string; targetName: string }[], opts: { inPlace: boolean; outDir: string }): Promise<JobResult[]>
  onProgress(callback: (event: ProgressEvent) => void): () => void
  onBackgroundProgress(callback: (event: BackgroundProgressEvent) => void): () => void
}
