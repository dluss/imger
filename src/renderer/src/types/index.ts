export type AppMode = 'compress' | 'resize' | 'convert' | 'extract' | 'presets'

export type FileStatus = 'idle' | 'processing' | 'done' | 'error'

export type OutputFormat = 'jpg' | 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'tiff'

export interface FileItem {
  id: string
  path: string
  name: string
  ext: string
  isVideo: boolean
  size: number
  preview?: string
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
