export type AppMode = 'home' | 'remove-bg' | 'compress' | 'resize' | 'convert' | 'extract' | 'presets' | 'metadata' | 'rename' | 'download' | 'settings' | 'about'

export type ThemeId = 'midnight' | 'light' | 'soft-dark' | 'soft-light' | 'atelier-light' | 'atelier-dark' | 'aura'

export type RenameCaseTransform = 'none' | 'lower' | 'upper' | 'title'
export type RenameTarget = 'inPlace' | 'copy'
export type RenameMode = 'simple' | 'advanced'

export interface RenameCleanup {
  stripCameraPrefix: boolean   // IMG_1234, DSC_, PXL_, Screenshot_, VID_, etc.
  separatorsToSpaces: boolean  // "_" and "." between words → " "
  collapseSpaces: boolean      // multiple spaces → one
  stripDuplicateMarks: boolean // "(1)", " - Copy", " copy 2" tails
  trimEdges: boolean           // whitespace and dots from start/end
}

export interface OutputNamingSettings {
  enabled: boolean
  pattern: string         // e.g. "{name}", supports tokens
  prefix: string
  suffix: string
  counterStart: number
  counterStep: number
  counterPad: number      // e.g. 3 → 001
}

export interface RenameSettings {
  // shared
  mode: RenameMode
  target: RenameTarget

  // simple-mode
  simpleBaseName: string       // empty = keep source name; non-empty = "{base} 001, 002…"
  simpleStart: number
  cleanup: RenameCleanup

  // shared cosmetics (apply in both modes)
  caseTransform: RenameCaseTransform
  prefix: string
  suffix: string

  // advanced-mode
  pattern: string
  find: string
  replace: string
  useRegex: boolean
  counterStart: number
  counterStep: number
  counterPad: number
  trim: boolean
}

export interface RenameJob {
  src: string
  targetName: string  // basename WITH extension
}

export interface RenameJobResult {
  src: string
  outPath: string
  error?: string
  skipped?: boolean
}

export type DownloadStatus = 'idle' | 'checking' | 'downloading' | 'done' | 'error'

export interface DownloadSettings {
  url: string
  quality: DownloadQuality
  noWatermark: boolean
  audioOnly: boolean
  customFilename: string
  cookieSource: DownloadCookieSource
}

export interface DownloadItem {
  id: string
  url: string
  platform: DownloadPlatform
  title: string
  thumbnail?: string
  status: DownloadStatus
  progress: number
  speed: string
  eta?: string
  phase?: DownloadProgressPhase
  outputPath?: string
  error?: string
}

export interface MetadataFields {
  title: string
  description: string
  creator: string
  copyright: string
  keywords: string
  dateTaken: string      // ISO date string, e.g. "2024-06-15T14:30:00"
  latitude: string       // decimal degrees, e.g. "40.7128"
  longitude: string      // decimal degrees, e.g. "-74.0060"
  cameraMake: string
  cameraModel: string
}

export interface MetadataSettings extends MetadataFields {
  mode: 'batch' | 'perFile'
  overwriteOriginals: boolean
  stripExisting: boolean  // strip all existing EXIF before writing (vs merge)
  format: 'original' | 'jpg' | 'png' | 'webp' | 'avif'
  quality: number
}

export type FileStatus = 'idle' | 'processing' | 'done' | 'error'

export type OutputFormat = 'jpg' | 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff'

export interface FileItem {
  id: string
  path: string
  name: string
  ext: string
  isVideo: boolean
  size: number
  width?: number
  height?: number
  duration?: number
  preview?: string
  framePreview?: string
  framePreviewTimestamp?: string
  framePreviewLoading?: boolean
  framePreviewError?: string
  status: FileStatus
  outputPath?: string
  outputSize?: number
  error?: string
}

export interface Preset {
  id: string
  name: string
  platform: string
  width: number
  height: number
  ratio: string
  description?: string
}

export interface CompressSettings {
  quality: number
  format: OutputFormat | 'original'
}

export interface ResizeSettings {
  width: number | undefined
  height: number | undefined
  lockAspect: boolean
  fit: 'contain' | 'cover' | 'fill' | 'inside' | 'outside'
  crop: boolean
  format: OutputFormat | 'original'
}

export interface ConvertSettings {
  targetFormat: OutputFormat
}

export interface ExtractSettings {
  format: 'png' | 'jpg'
  timestamp: string
}

export interface BackgroundSettings {
  model: 'small' | 'medium'
  edge: 'detail' | 'balanced' | 'crisp'
  preserveShadows: boolean
}

export interface PresetSettings {
  preset: Preset | null
  format: OutputFormat | 'original'
}

export interface JobResult {
  src: string
  outPath: string
  originalSize?: number
  outputSize?: number
  error?: string
}
import type {
  DownloadCookieSource,
  DownloadPlatform,
  DownloadProgressPhase,
  DownloadQuality,
} from '../../../shared/api'

export type { DownloadCookieSource, DownloadPlatform, DownloadProgressPhase, DownloadQuality }
