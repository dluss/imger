import { describe, expect, it } from 'vitest'
import {
  buildDownloadArgs,
  classifyDownloadError,
  detectPlatform,
  getDownloaderAssetName,
  getDownloaderBootstrapUrl,
  parseOutputMarker,
  parseProgressLine,
  normalizeDownloadProgress,
  sanitizeFilename,
  shouldCheckForUpdate,
} from './downloader'
import type { DownloadOptions } from '../../shared/api'

const options: DownloadOptions = {
  quality: '1080p',
  noWatermark: false,
  audioOnly: false,
  cookieSource: 'none',
}

describe('downloader arguments and parsing', () => {
  it('sanitizes cross-platform filenames and reserved Windows names', () => {
    expect(sanitizeFilename('  demo: video?.mp4  ')).toBe('demo video .mp4')
    expect(sanitizeFilename('CON')).toBe('video')
  })

  it('adds browser cookies only after explicit opt-in', () => {
    const publicArgs = buildDownloadArgs('https://youtu.be/test', 'C:\\Downloads', options)
    expect(publicArgs).not.toContain('--cookies-from-browser')
    const signedInArgs = buildDownloadArgs('https://youtu.be/test', 'C:\\Downloads', { ...options, cookieSource: 'firefox' })
    expect(signedInArgs.slice(signedInArgs.indexOf('--cookies-from-browser'), signedInArgs.indexOf('--cookies-from-browser') + 2))
      .toEqual(['--cookies-from-browser', 'firefox'])
  })

  it('uses MP4-first formats, bounded fragments, and an argument terminator', () => {
    const args = buildDownloadArgs('https://example.com/watch?v=x', '/tmp/out', options)
    expect(args).toContain('--concurrent-fragments')
    expect(args).toContain('--progress')
    expect(args.slice(args.indexOf('--encoding'), args.indexOf('--encoding') + 2)).toEqual(['--encoding', 'utf-8'])
    expect(args[args.length - 2]).toBe('--')
    expect(args.join(' ')).toContain('[ext=mp4]')
  })

  it('parses progress and final output markers', () => {
    const videoProgress = parseProgressLine('__IMGER_PROGRESS__ 42.5%|3.1MiB/s|00:12|avc1.640028|none')
    expect(videoProgress).toEqual({ percent: 42.5, speed: '3.1MiB/s', eta: '00:12', phase: 'video' })
    expect(normalizeDownloadProgress(videoProgress!, false).percent).toBeCloseTo(30.6)
    const audioProgress = parseProgressLine('__IMGER_PROGRESS__ 50%|1.2MiB/s|00:03|none|mp4a.40.2')
    expect(normalizeDownloadProgress(audioProgress!, false).percent).toBe(82)
    expect(parseOutputMarker('__IMGER_FILE__C:\\Videos\\demo.mp4')).toEqual({ type: 'file', value: 'C:\\Videos\\demo.mp4' })
    expect(parseOutputMarker('__IMGER_TITLE__Demo')).toEqual({ type: 'title', value: 'Demo' })
  })
})

describe('downloader diagnostics', () => {
  it('selects standalone downloader binaries for Windows and both Mac architectures', () => {
    expect(getDownloaderAssetName('win32', 'x64')).toBe('yt-dlp.exe')
    expect(getDownloaderAssetName('darwin', 'x64')).toBe('yt-dlp_macos')
    expect(getDownloaderAssetName('darwin', 'arm64')).toBe('yt-dlp_macos')
    expect(getDownloaderBootstrapUrl('darwin', 'arm64')).toBe(
      'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos'
    )
  })

  it('detects supported platform hosts without substring spoofing', () => {
    expect(detectPlatform('https://www.youtube.com/watch?v=x')).toBe('youtube')
    expect(detectPlatform('https://youtube.com.example.test/video')).toBe('other')
  })

  it('maps common failures to actionable categories', () => {
    expect(classifyDownloadError('ERROR: Sign in to confirm your age').code).toBe('authentication_required')
    expect(classifyDownloadError('HTTP Error 429: Too Many Requests').code).toBe('rate_limited')
    expect(classifyDownloadError('Unsupported URL').retryable).toBe(false)
  })

  it('throttles updater checks to once per day', () => {
    const now = 2_000_000_000
    expect(shouldCheckForUpdate(now - 60_000, now)).toBe(false)
    expect(shouldCheckForUpdate(now - 24 * 60 * 60 * 1000, now)).toBe(true)
  })
})
