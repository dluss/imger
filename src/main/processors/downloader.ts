import { createRequire } from 'module'
import path from 'path'
import fs from 'fs/promises'
import https from 'https'
import http from 'http'
import { app } from 'electron'

const require = createRequire(import.meta.url)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const YTDlpWrap = require('yt-dlp-wrap').default as any

export type DownloadQuality = 'best' | '1080p' | '720p' | '480p' | '360p' | 'audio'
export type DownloadPlatform = 'youtube' | 'tiktok' | 'instagram' | 'other'

export interface DownloadOptions {
  quality: DownloadQuality
  noWatermark: boolean
  audioOnly: boolean
  customFilename?: string
}

export interface DownloadProgressEvent {
  percent: number
  speed: string
  eta: string
}

export function detectPlatform(url: string): DownloadPlatform {
  if (/youtube\.com|youtu\.be/.test(url)) return 'youtube'
  if (/tiktok\.com/.test(url)) return 'tiktok'
  if (/instagram\.com/.test(url)) return 'instagram'
  return 'other'
}

function getBinaryPath(): string {
  const dir = app.getPath('userData')
  return path.join(dir, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp')
}

async function getYtDlp(): Promise<InstanceType<typeof YTDlpWrap>> {
  const binaryPath = getBinaryPath()
  try {
    await fs.access(binaryPath)
  } catch {
    // Binary not present — download from GitHub
    await YTDlpWrap.downloadFromGithub(binaryPath)
  }
  return new YTDlpWrap(binaryPath)
}

function buildFormatArg(url: string, opts: DownloadOptions): string[] {
  const platform = detectPlatform(url)

  if (opts.audioOnly) {
    return ['-f', 'bestaudio/best', '--extract-audio', '--audio-format', 'mp3']
  }

  if (platform === 'tiktok' && opts.noWatermark) {
    // Try to get the watermark-free stream first; fall back to best otherwise
    return ['-f', 'download_addr-2/download_addr/bestvideo+bestaudio/best']
  }

  // Always re-encode audio to AAC — Opus inside MP4 is not playable on Windows.
  // --postprocessor-args forces ffmpeg to transcode audio to AAC during the merge step,
  // regardless of which audio format yt-dlp selected.
  const audioFix = ['--postprocessor-args', 'ffmpeg:-c:a aac -b:a 192k', '--merge-output-format', 'mp4']

  switch (opts.quality) {
    case '1080p': return ['-f', 'bestvideo[height<=1080]+bestaudio/best[height<=1080]/best', ...audioFix]
    case '720p':  return ['-f', 'bestvideo[height<=720]+bestaudio/best[height<=720]/best',   ...audioFix]
    case '480p':  return ['-f', 'bestvideo[height<=480]+bestaudio/best[height<=480]/best',   ...audioFix]
    case '360p':  return ['-f', 'bestvideo[height<=360]+bestaudio/best[height<=360]/best',   ...audioFix]
    default:      return ['-f', 'bestvideo+bestaudio/best',                                  ...audioFix]
  }
}

export async function downloadVideo(
  url: string,
  outDir: string,
  opts: DownloadOptions,
  onProgress: (e: DownloadProgressEvent) => void
): Promise<{ outPath: string; title: string; error?: string }> {
  await fs.mkdir(outDir, { recursive: true })

  const ytDlp = await getYtDlp()

  const filenameTpl = opts.customFilename
    ? path.join(outDir, `${opts.customFilename}.%(ext)s`)
    : path.join(outDir, '%(title)s.%(ext)s')

  const formatArgs = buildFormatArg(url, opts)

  const args = [
    url,
    '-o', filenameTpl,
    '--no-playlist',
    '--newline',
    ...formatArgs,
  ]

  return new Promise((resolve) => {
    let title = ''
    let outPath = ''
    let lastError = ''

    const proc = ytDlp.exec(args)

    proc.on('ytDlpEvent', (eventType: string, eventData: string) => {
      if (eventType === 'download') {
        // Parse progress line: "  5.2% of 128.34MiB at 2.50MiB/s ETA 00:48"
        const pct = parseFloat(eventData.match(/(\d+\.?\d*)%/)?.[1] ?? '0')
        const speed = eventData.match(/at\s+([^\s]+)/)?.[1] ?? ''
        const eta = eventData.match(/ETA\s+([^\s]+)/)?.[1] ?? ''
        onProgress({ percent: pct, speed, eta })
      }
      if (eventType === 'info') {
        const m = eventData.match(/\[download\] Destination: (.+)/)
        if (m) outPath = m[1].trim()
        const t = eventData.match(/\[info\] .+: Downloading .+ "(.+)"/)
        if (t) title = t[1]
      }
    })

    proc.on('error', (err: Error) => {
      lastError = err.message
    })

    proc.on('close', () => {
      if (lastError) {
        resolve({ outPath: '', title, error: lastError })
      } else {
        resolve({ outPath, title })
      }
    })
  })
}

function fetchAsDataUrl(src: string): Promise<string> {
  return new Promise((resolve) => {
    const mod = src.startsWith('https') ? https : http
    mod.get(src, (res) => {
      // Follow one redirect (YouTube thumbnails sometimes redirect)
      if ((res.statusCode === 301 || res.statusCode === 302) && res.headers.location) {
        fetchAsDataUrl(res.headers.location).then(resolve).catch(() => resolve(''))
        return
      }
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer) => chunks.push(c))
      res.on('end', () => {
        const buf = Buffer.concat(chunks)
        const mime = (res.headers['content-type'] as string | undefined) ?? 'image/jpeg'
        resolve(`data:${mime};base64,${buf.toString('base64')}`)
      })
      res.on('error', () => resolve(''))
    }).on('error', () => resolve(''))
  })
}

export async function fetchVideoInfo(url: string): Promise<{ title: string; thumbnail: string }> {
  try {
    const ytDlp = await getYtDlp()
    const info = await ytDlp.getVideoInfo(url)
    const title = (info?.title as string) ?? ''
    const thumbUrl = (info?.thumbnail as string) ?? ''
    const thumbnail = thumbUrl ? await fetchAsDataUrl(thumbUrl) : ''
    return { title, thumbnail }
  } catch {
    return { title: '', thumbnail: '' }
  }
}
