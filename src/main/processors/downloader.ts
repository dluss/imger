import { createRequire } from 'module'
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import path from 'path'
import fs from 'fs/promises'
import http from 'http'
import https from 'https'
import { app } from 'electron'
import { getFfmpegPath } from './media-tools'
import type {
  DownloadCookieSource,
  DownloadError,
  DownloadInfo,
  DownloadOptions,
  DownloadPlatform,
  DownloadProgressPhase,
  DownloadProgressEvent,
  DownloadResult,
  DownloaderStatus,
} from '../../shared/api'

const require = createRequire(import.meta.url)
// yt-dlp-wrap is retained only for its redirect-aware file downloader.
// Runtime commands use direct spawn so stdout, stderr, exit, and cancellation are deterministic.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const YTDlpWrap = require('yt-dlp-wrap').default as any

const UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000
const MAX_STDERR = 32_000
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024
const activeDownloads = new Map<string, ChildProcessWithoutNullStreams>()
const cancelledDownloads = new Set<string>()

let initializePromise: Promise<string> | null = null
let downloaderStatus: DownloaderStatus = {
  state: 'missing',
  version: '',
  channel: 'nightly',
}

interface UpdateMetadata {
  lastCheckedAt: number
}

export function getDownloaderAssetName(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): string {
  if (platform === 'win32') return 'yt-dlp.exe'
  if (platform === 'darwin') return 'yt-dlp_macos'
  if (platform === 'linux') {
    if (arch === 'arm64') return 'yt-dlp_linux_aarch64'
    if (arch === 'arm') return 'yt-dlp_linux_armv7l'
    return 'yt-dlp_linux'
  }
  throw new Error(`The downloader does not provide a standalone executable for ${platform}-${arch}.`)
}

export function getDownloaderBootstrapUrl(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): string {
  return `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${getDownloaderAssetName(platform, arch)}`
}

export function shouldCheckForUpdate(lastCheckedAt: number, now = Date.now()): boolean {
  return now - lastCheckedAt >= UPDATE_INTERVAL_MS
}

export function detectPlatform(url: string): DownloadPlatform {
  const host = safeUrl(url)?.hostname.toLowerCase() ?? ''
  if (host === 'youtu.be' || host.endsWith('.youtube.com') || host === 'youtube.com') return 'youtube'
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok'
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram'
  return 'other'
}

function safeUrl(input: string): URL | null {
  try {
    const parsed = new URL(input)
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) return null
    return parsed
  } catch {
    return null
  }
}

export function sanitizeFilename(input: string): string {
  const value = input
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 160)
  if (!value || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(value)) return 'video'
  return value
}

function getBinaryPath(): string {
  return path.join(app.getPath('userData'), 'tools', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp')
}

function getUpdateMetadataPath(): string {
  return path.join(app.getPath('userData'), 'tools', 'yt-dlp-update.json')
}

async function binaryExists(binaryPath: string): Promise<boolean> {
  try {
    await fs.access(binaryPath)
    return true
  } catch {
    return false
  }
}

function toolEnvironment(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
  }
}

async function runSimple(binaryPath: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, args, {
      windowsHide: true,
      shell: false,
      env: toolEnvironment(),
    })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => { stdout += chunk })
    child.stderr.on('data', (chunk: string) => { stderr = `${stderr}${chunk}`.slice(-MAX_STDERR) })
    child.once('error', reject)
    child.once('close', (code) => {
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(stderr.trim() || `yt-dlp exited with code ${code ?? 'unknown'}`))
    })
  })
}

async function readUpdateMetadata(): Promise<UpdateMetadata> {
  try {
    return JSON.parse(await fs.readFile(getUpdateMetadataPath(), 'utf8')) as UpdateMetadata
  } catch {
    return { lastCheckedAt: 0 }
  }
}

async function writeUpdateMetadata(lastCheckedAt: number): Promise<void> {
  await fs.mkdir(path.dirname(getUpdateMetadataPath()), { recursive: true })
  await fs.writeFile(getUpdateMetadataPath(), JSON.stringify({ lastCheckedAt }), 'utf8')
}

async function ensureDownloader(forceUpdate = false): Promise<string> {
  if (initializePromise) return initializePromise

  initializePromise = (async () => {
    const binaryPath = getBinaryPath()
    let exists = await binaryExists(binaryPath)
    downloaderStatus = { ...downloaderStatus, state: 'updating', warning: undefined }

    try {
      if (!exists) {
        await fs.mkdir(path.dirname(binaryPath), { recursive: true })
        const temporaryPath = `${binaryPath}.download`
        await fs.rm(temporaryPath, { force: true })
        try {
          await YTDlpWrap.downloadFile(getDownloaderBootstrapUrl(), temporaryPath)
          if (process.platform !== 'win32') await fs.chmod(temporaryPath, 0o755)
          await fs.rename(temporaryPath, binaryPath)
        } catch (error) {
          await fs.rm(temporaryPath, { force: true }).catch(() => undefined)
          throw error
        }
        exists = true
      }

      const metadata = await readUpdateMetadata()
      const stale = shouldCheckForUpdate(metadata.lastCheckedAt)
      if (forceUpdate || stale) {
        try {
          await runSimple(binaryPath, ['--update-to', 'nightly'])
          await writeUpdateMetadata(Date.now())
        } catch (error) {
          if (!exists) throw error
          // A failed network check still counts as today's check. The cached
          // binary remains usable without retrying the update on every job.
          await writeUpdateMetadata(Date.now()).catch(() => undefined)
          downloaderStatus.warning = `Update check failed; using the cached downloader. ${error instanceof Error ? error.message : String(error)}`
        }
      }

      const { stdout } = await runSimple(binaryPath, ['--version'])
      const lastCheckedAt = (await readUpdateMetadata()).lastCheckedAt || undefined
      downloaderStatus = {
        state: 'ready',
        version: stdout.trim().split(/\r?\n/)[0] ?? '',
        channel: 'nightly',
        lastCheckedAt,
        warning: downloaderStatus.warning,
      }
      return binaryPath
    } catch (error) {
      downloaderStatus = {
        state: 'error',
        version: '',
        channel: 'nightly',
        warning: error instanceof Error ? error.message : String(error),
      }
      throw error
    } finally {
      initializePromise = null
    }
  })()

  return initializePromise
}

export async function getDownloaderStatus(): Promise<DownloaderStatus> {
  try {
    await ensureDownloader(false)
  } catch {
    // The structured status contains the actionable failure.
  }
  return { ...downloaderStatus }
}

export async function updateDownloader(): Promise<DownloaderStatus> {
  try {
    await ensureDownloader(true)
  } catch {
    // The structured status contains the actionable failure.
  }
  return { ...downloaderStatus }
}

function commonArgs(cookieSource: DownloadCookieSource): string[] {
  const args = [
    '--ignore-config',
    '--encoding', 'utf-8',
    '--no-playlist',
    '--js-runtimes', `node:${process.execPath}`,
    '--ffmpeg-location', getFfmpegPath(),
  ]
  if (cookieSource !== 'none') args.push('--cookies-from-browser', cookieSource)
  return args
}

function formatSelector(opts: DownloadOptions): string[] {
  if (opts.audioOnly) {
    return ['-f', 'bestaudio/best', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0']
  }
  if (opts.noWatermark) {
    return ['-f', 'download_addr-2/download_addr/bv*+ba/b']
  }

  const height = opts.quality === 'best' ? '' : `[height<=${opts.quality.replace('p', '')}]`
  const selector = [
    `bv*[ext=mp4][vcodec^=avc1]${height}+ba[ext=m4a][acodec^=mp4a]`,
    `bv*${height}[ext=mp4]+ba[ext=m4a]`,
    `b[ext=mp4][vcodec^=avc1][acodec^=mp4a]${height}`,
    `b${height}[ext=mp4]`,
    `bv*${height}+ba`,
    `b${height}`,
    'b',
  ].join('/')
  return ['-f', selector, '--merge-output-format', 'mp4']
}

export function buildDownloadArgs(url: string, outDir: string, opts: DownloadOptions): string[] {
  const customName = opts.customFilename ? sanitizeFilename(opts.customFilename) : ''
  const outputTemplate = customName
    ? `${customName}.%(ext)s`
    : '%(title).180B [%(id)s].%(ext)s'

  return [
    ...commonArgs(opts.cookieSource),
    '--no-simulate',
    '--progress',
    '--newline',
    '--progress-delta', '0.2',
    '--concurrent-fragments', '4',
    '--retries', '3',
    '--fragment-retries', '5',
    '--retry-sleep', 'fragment:exp=1:5',
    '--progress-template', 'download:__IMGER_PROGRESS__%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(info.vcodec)s|%(info.acodec)s',
    '--progress-template', 'postprocess:__IMGER_POSTPROCESS__%(progress.status)s',
    '--print', 'after_move:__IMGER_FILE__%(filepath)s',
    '--print', 'after_move:__IMGER_TITLE__%(title)s',
    '-P', outDir,
    '-o', outputTemplate,
    ...formatSelector(opts),
    '--', url,
  ]
}

export function parseProgressLine(line: string): Omit<DownloadProgressEvent, 'id'> | null {
  const cleanLine = line.replace(/\x1b\[[0-9;]*m/g, '').trim()
  if (!cleanLine.startsWith('__IMGER_PROGRESS__')) return null
  const [percentText = '', speed = '', eta = '', videoCodec = '', audioCodec = ''] = cleanLine.slice('__IMGER_PROGRESS__'.length).split('|')
  const percent = Number.parseFloat(percentText.replace('%', '').trim())
  const hasVideo = videoCodec.trim() !== '' && videoCodec.trim() !== 'none' && videoCodec.trim() !== 'NA'
  const hasAudio = audioCodec.trim() !== '' && audioCodec.trim() !== 'none' && audioCodec.trim() !== 'NA'
  const phase: DownloadProgressPhase = hasVideo && !hasAudio
    ? 'video'
    : hasAudio && !hasVideo
      ? 'audio'
      : 'media'
  return {
    percent: Number.isFinite(percent) ? percent : 0,
    speed: speed.trim() === 'NA' ? '' : speed.trim(),
    eta: eta.trim() === 'NA' ? '' : eta.trim(),
    phase,
  }
}

export function normalizeDownloadProgress(
  progress: Omit<DownloadProgressEvent, 'id'>,
  audioOnly: boolean
): Omit<DownloadProgressEvent, 'id'> {
  const rawPercent = Math.max(0, Math.min(100, progress.percent))
  let percent: number
  if (audioOnly) percent = rawPercent * 0.94
  else if (progress.phase === 'video') percent = rawPercent * 0.72
  else if (progress.phase === 'audio') percent = 72 + rawPercent * 0.2
  else percent = rawPercent * 0.92
  return { ...progress, percent: Math.min(96, percent) }
}

export type DownloaderOutputMarker = { type: 'file' | 'title'; value: string }

export function parseOutputMarker(line: string): DownloaderOutputMarker | null {
  if (line.startsWith('__IMGER_FILE__')) return { type: 'file', value: line.slice('__IMGER_FILE__'.length).trim() }
  if (line.startsWith('__IMGER_TITLE__')) return { type: 'title', value: line.slice('__IMGER_TITLE__'.length).trim() }
  return null
}

export function classifyDownloadError(detail: string): DownloadError {
  const text = detail.toLowerCase()
  if (text.includes('sign in') || text.includes('login required') || text.includes('cookies')) {
    return { code: 'authentication_required', message: 'This video requires browser authentication. Choose a signed-in browser and retry.', detail, retryable: true }
  }
  if (text.includes('429') || text.includes('too many requests') || text.includes('rate limit')) {
    return { code: 'rate_limited', message: 'The site is rate limiting this connection. Wait a while, then retry.', detail, retryable: true }
  }
  if (text.includes('unsupported url') || text.includes('no suitable extractor')) {
    return { code: 'unsupported_url', message: 'This URL is not currently supported by the downloader.', detail, retryable: false }
  }
  if (text.includes('requested format is not available') || text.includes('no video formats')) {
    return { code: 'format_unavailable', message: 'The selected quality is unavailable. Try Best available or a lower quality.', detail, retryable: true }
  }
  if (text.includes('ffmpeg') || text.includes('postprocess') || text.includes('merge')) {
    return { code: 'postprocess_failed', message: 'The media downloaded, but FFmpeg could not finish the output file.', detail, retryable: true }
  }
  if (text.includes('timed out') || text.includes('network') || text.includes('connection') || text.includes('http error')) {
    return { code: 'network', message: 'The download failed because of a network or remote-site error.', detail, retryable: true }
  }
  return { code: 'unknown', message: 'The downloader could not complete this video.', detail, retryable: true }
}

export async function downloadVideo(
  id: string,
  url: string,
  outDir: string,
  opts: DownloadOptions,
  onProgress: (event: Omit<DownloadProgressEvent, 'id'>) => void
): Promise<DownloadResult> {
  if (!safeUrl(url)) {
    return { outPath: '', title: '', error: { code: 'invalid_url', message: 'Enter a valid HTTP or HTTPS video URL.', retryable: false } }
  }

  await fs.mkdir(outDir, { recursive: true })
  let binaryPath: string
  try {
    binaryPath = await ensureDownloader(false)
  } catch (error) {
    return { outPath: '', title: '', error: { code: 'tool_unavailable', message: 'The downloader could not be installed or updated.', detail: error instanceof Error ? error.message : String(error), retryable: true } }
  }

  return new Promise((resolve) => {
    const child = spawn(binaryPath, buildDownloadArgs(url, outDir, opts), {
      windowsHide: true,
      shell: false,
      env: toolEnvironment(),
    })
    activeDownloads.set(id, child)
    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    let stdoutBuffer = ''
    let stderrBuffer = ''
    let stderr = ''
    let outPath = ''
    let title = opts.customFilename ? sanitizeFilename(opts.customFilename) : ''
    let settled = false
    let latestPercent = 0

    const finish = (result: DownloadResult) => {
      if (settled) return
      settled = true
      activeDownloads.delete(id)
      cancelledDownloads.delete(id)
      resolve(result)
    }

    const consumeLine = (line: string) => {
      const progress = parseProgressLine(line.trim())
      if (progress) {
        const normalized = normalizeDownloadProgress(progress, opts.audioOnly)
        latestPercent = Math.max(latestPercent, normalized.percent)
        onProgress({ ...normalized, percent: latestPercent })
      } else if (line.includes('__IMGER_POSTPROCESS__')) {
        latestPercent = Math.max(latestPercent, 96)
        onProgress({ percent: latestPercent, speed: '', eta: '', phase: 'processing' })
      }
      else {
        const marker = parseOutputMarker(line)
        if (marker?.type === 'file') outPath = marker.value
        if (marker?.type === 'title') title = marker.value
      }
    }

    child.stdout.on('data', (chunk: string) => {
      stdoutBuffer += chunk
      const lines = stdoutBuffer.split(/\r?\n/)
      stdoutBuffer = lines.pop() ?? ''
      lines.forEach(consumeLine)
    })
    child.stderr.on('data', (chunk: string) => {
      stderr = `${stderr}${chunk}`.slice(-MAX_STDERR)
      stderrBuffer += chunk
      const lines = stderrBuffer.split(/\r?\n/)
      stderrBuffer = lines.pop() ?? ''
      lines.forEach(consumeLine)
    })
    child.once('error', (error) => finish({ outPath: '', title, error: classifyDownloadError(error.message) }))
    child.once('close', (code) => {
      if (stdoutBuffer) consumeLine(stdoutBuffer)
      if (stderrBuffer) consumeLine(stderrBuffer)
      if (cancelledDownloads.has(id)) {
        finish({ outPath: '', title, error: { code: 'cancelled', message: 'Download cancelled.', retryable: true } })
      } else if (code === 0 && outPath) {
        finish({ outPath, title })
      } else {
        finish({ outPath: '', title, error: classifyDownloadError(stderr || `yt-dlp exited with code ${code ?? 'unknown'}`) })
      }
    })
  })
}

export function cancelDownload(id: string): boolean {
  const child = activeDownloads.get(id)
  if (!child?.pid) return false
  cancelledDownloads.add(id)
  if (process.platform === 'win32') {
    const killer = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false })
    killer.once('error', () => child.kill())
  } else {
    child.kill('SIGTERM')
    const forceTimer = setTimeout(() => child.kill('SIGKILL'), 5_000)
    forceTimer.unref()
  }
  return true
}

function fetchAsDataUrl(src: string, redirects = 0): Promise<string> {
  return new Promise((resolve) => {
    const url = safeUrl(src)
    if (!url || redirects > 3) return resolve('')
    const client = url.protocol === 'https:' ? https : http
    const request = client.get(url, { timeout: 10_000 }, (response) => {
      const status = response.statusCode ?? 0
      if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
        response.resume()
        fetchAsDataUrl(new URL(response.headers.location, url).toString(), redirects + 1).then(resolve)
        return
      }
      if (status < 200 || status >= 300) {
        response.resume()
        resolve('')
        return
      }
      const declaredSize = Number(response.headers['content-length'] ?? 0)
      if (declaredSize > MAX_THUMBNAIL_BYTES) {
        response.destroy()
        resolve('')
        return
      }
      const chunks: Buffer[] = []
      let size = 0
      response.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > MAX_THUMBNAIL_BYTES) response.destroy()
        else chunks.push(chunk)
      })
      response.on('end', () => {
        if (size > MAX_THUMBNAIL_BYTES) return resolve('')
        const mime = String(response.headers['content-type'] ?? 'image/jpeg').split(';')[0]
        resolve(`data:${mime};base64,${Buffer.concat(chunks).toString('base64')}`)
      })
      response.on('error', () => resolve(''))
    })
    request.on('timeout', () => request.destroy())
    request.on('error', () => resolve(''))
  })
}

export async function fetchVideoInfo(
  url: string,
  cookieSource: DownloadCookieSource = 'none'
): Promise<DownloadInfo> {
  const platform = detectPlatform(url)
  if (!safeUrl(url)) return { title: '', thumbnail: '', platform }
  try {
    const binaryPath = await ensureDownloader(false)
    const { stdout } = await runSimple(binaryPath, [
      ...commonArgs(cookieSource),
      '--skip-download',
      '--dump-single-json',
      '--', url,
    ])
    const info = JSON.parse(stdout.trim()) as Record<string, unknown>
    const thumbnailUrl = typeof info.thumbnail === 'string' ? info.thumbnail : ''
    return {
      title: typeof info.title === 'string' ? info.title : '',
      thumbnail: thumbnailUrl ? await fetchAsDataUrl(thumbnailUrl) : '',
      extractor: typeof info.extractor_key === 'string' ? info.extractor_key : undefined,
      platform,
    }
  } catch {
    return { title: '', thumbnail: '', platform }
  }
}
