import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { nanoid } from './nanoid'
import type { FileItem } from '../types'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

export function formatSavings(original: number, output: number): string {
  if (!original || !output) return ''
  const saved = original - output
  const percent = Math.round((saved / original) * 100)
  if (percent <= 0) return `+${formatBytes(Math.abs(saved))}`
  return `-${percent}% (${formatBytes(saved)} saved)`
}

export function getExtension(filePath: string): string {
  const parts = filePath.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
}

export function getBaseName(filePath: string): string {
  const parts = filePath.replace(/\\/g, '/').split('/')
  return parts[parts.length - 1]
}

export function isVideoFile(filePath: string): boolean {
  const videoExts = ['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv', 'wmv', 'm4v', '3gp', 'ts', 'mts', 'mpeg', 'mpg']
  return videoExts.includes(getExtension(filePath))
}

export function isImageFile(filePath: string): boolean {
  const imageExts = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'tiff', 'tif', 'bmp', 'heic', 'heif']
  return imageExts.includes(getExtension(filePath))
}

export function createFileItem(filePath: string, size = 0): FileItem {
  const name = getBaseName(filePath)
  const ext = getExtension(filePath)
  return {
    id: nanoid(),
    path: filePath,
    name,
    ext,
    isVideo: isVideoFile(filePath),
    size,
    status: 'idle',
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}
