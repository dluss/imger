import React, { useEffect, useRef, useState } from 'react'
import { Download, Link, Loader2, Music, Droplets, FolderOpen, ClipboardPaste, RefreshCw, ShieldCheck } from 'lucide-react'
import { Select } from '../ui/Select'
import { Toggle } from '../ui/Toggle'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'
import type { DownloaderStatus } from '../../../../shared/api'
import type { DownloadCookieSource, DownloadPlatform } from '../../types'

const QUALITY_OPTIONS = [
  { value: 'best', label: 'Best available' },
  { value: '1080p', label: '1080p Full HD' },
  { value: '720p', label: '720p HD' },
  { value: '480p', label: '480p SD' },
  { value: '360p', label: '360p Low' },
]

const COOKIE_OPTIONS = [
  { value: 'none', label: 'No sign-in (public videos)' },
  { value: 'chrome', label: 'Use Chrome sign-in' },
  { value: 'edge', label: 'Use Edge sign-in' },
  { value: 'firefox', label: 'Use Firefox sign-in' },
]

const PLATFORM_LABELS: Record<DownloadPlatform, string> = {
  youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', other: 'Web',
}
const PLATFORM_COLORS: Record<DownloadPlatform, string> = {
  youtube: 'rgba(255,255,255,.10)', tiktok: 'rgba(255,255,255,.08)', instagram: 'rgba(255,255,255,.07)', other: 'rgba(255,255,255,.06)',
}
const PLATFORM_TEXT: Record<DownloadPlatform, string> = {
  youtube: '#DADAD6', tiktok: '#CCCCCA', instagram: '#BDBDBB', other: '#AEAEAC',
}

type VideoInfo = Awaited<ReturnType<typeof window.api.fetchVideoInfo>>

// One details lookup per link, shared by the panel and the download card, so
// pressing Download before the title and thumbnail arrive still fills them in.
const infoRequests = new Map<string, Promise<VideoInfo>>()
function requestVideoInfo(url: string, cookieSource: DownloadCookieSource): Promise<VideoInfo> {
  const key = `${cookieSource}\n${url}`
  let request = infoRequests.get(key)
  if (!request) {
    request = window.api.fetchVideoInfo(url, cookieSource)
    infoRequests.set(key, request)
    // Keep successful lookups; let failed or empty ones be retried.
    request.then((info) => { if (!info.title) infoRequests.delete(key) }, () => infoRequests.delete(key))
  }
  return request
}

export const DownloadPanel: React.FC = () => {
  const downloadSettings = useAppStore((state) => state.downloadSettings)
  const updateDownloadSettings = useAppStore((state) => state.updateDownloadSettings)
  const outputDir = useAppStore((state) => state.outputDir)
  const setOutputDir = useAppStore((state) => state.setOutputDir)
  const addDownload = useAppStore((state) => state.addDownload)
  const updateDownload = useAppStore((state) => state.updateDownload)
  const [platform, setPlatform] = useState<DownloadPlatform>('other')
  const [titleLoading, setTitleLoading] = useState(false)
  const [metadataUnavailable, setMetadataUnavailable] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [toolStatus, setToolStatus] = useState<DownloaderStatus | null>(null)
  const [toolUpdating, setToolUpdating] = useState(false)
  const requestVersion = useRef(0)

  useEffect(() => {
    let mounted = true
    window.api.getDownloaderStatus().then((status) => mounted && setToolStatus(status))
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    const version = ++requestVersion.current
    const url = downloadSettings.url.trim()
    setMetadataUnavailable(false)
    setThumbnailUrl('')
    if (!url) {
      setPlatform('other')
      setTitleLoading(false)
      return
    }

    setPlatform('other')
    const timer = window.setTimeout(async () => {
      setTitleLoading(true)
      try {
        const detected = await window.api.detectPlatform(url)
        if (requestVersion.current !== version) return
        setPlatform(detected)
        const info = await requestVideoInfo(url, downloadSettings.cookieSource)
        if (requestVersion.current !== version) return
        if (info.title && !useAppStore.getState().downloadSettings.customFilename) updateDownloadSettings({ customFilename: info.title })
        else setMetadataUnavailable(true)
        if (info.thumbnail) setThumbnailUrl(info.thumbnail)
      } catch {
        if (requestVersion.current === version) setMetadataUnavailable(true)
      } finally {
        if (requestVersion.current === version) setTitleLoading(false)
      }
    }, 550)
    return () => window.clearTimeout(timer)
  }, [downloadSettings.url, downloadSettings.cookieSource]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const offProgress = window.api.onDownloadProgress(({ id, percent, speed, eta, phase }) => {
      updateDownload(id, { progress: percent, speed, eta, phase, status: 'downloading' })
    })
    const offDone = window.api.onDownloadDone(({ id, outPath, title, error }) => {
      updateDownload(id, {
        status: error ? 'error' : 'done',
        outputPath: outPath,
        title: title || '',
        error: error?.message,
        progress: error ? 0 : 100,
        phase: error ? undefined : 'processing',
      })
    })
    return () => { offProgress(); offDone() }
  }, [updateDownload])

  const handleDownload = async () => {
    const url = downloadSettings.url.trim()
    if (!url || !outputDir || isDownloading) return
    const id = `dl-${Date.now()}`
    const detected = platform !== 'other' ? platform : await window.api.detectPlatform(url)
    addDownload({
      id, url, platform: detected,
      title: downloadSettings.customFilename || url,
      thumbnail: thumbnailUrl || undefined,
      status: 'downloading', progress: 0, speed: '',
    })
    if (!thumbnailUrl || !downloadSettings.customFilename) {
      requestVideoInfo(url, downloadSettings.cookieSource).then((info) => {
        const card = useAppStore.getState().downloads.find((download) => download.id === id)
        if (!card) return
        updateDownload(id, {
          ...(info.thumbnail && !card.thumbnail ? { thumbnail: info.thumbnail } : {}),
          ...(info.title && card.title === url ? { title: info.title } : {}),
        })
      }).catch(() => undefined)
    }
    setIsDownloading(true)
    try {
      await window.api.startDownload(id, url, {
        quality: downloadSettings.audioOnly ? 'best' : downloadSettings.quality,
        noWatermark: downloadSettings.noWatermark,
        audioOnly: downloadSettings.audioOnly,
        customFilename: downloadSettings.customFilename || undefined,
        cookieSource: downloadSettings.cookieSource,
      }, outputDir)
    } finally {
      setIsDownloading(false)
      updateDownloadSettings({ url: '', customFilename: '' })
      setPlatform('other')
      setThumbnailUrl('')
    }
  }

  const handlePickFolder = async () => {
    const directory = await window.api.selectOutputFolder()
    if (directory) setOutputDir(directory)
  }

  const handleToolUpdate = async () => {
    setToolUpdating(true)
    setToolStatus(await window.api.updateDownloader())
    setToolUpdating(false)
  }

  const isTikTok = platform === 'tiktok'
  const canDownload = Boolean(downloadSettings.url.trim() && outputDir && !isDownloading)
  const controlsDisabled = isDownloading

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-text">Download</h3>
          <button
            type="button"
            onClick={handleToolUpdate}
            disabled={toolUpdating}
            className="min-h-8 px-2 flex items-center gap-1.5 rounded-md text-[11px] text-text-muted hover:text-text hover:bg-white/5 disabled:opacity-50"
            title="Update yt-dlp"
          >
            <RefreshCw size={12} className={toolUpdating ? 'animate-spin' : ''} />
            {toolStatus?.version || (toolStatus?.state === 'error' ? 'Repair' : 'Checking')}
          </button>
        </div>
        <p className="text-[13px] text-text-muted mt-1">YouTube, TikTok, Instagram and more</p>
        {toolStatus?.warning && <p role="status" className="text-[11px] text-warning mt-2 leading-relaxed">{toolStatus.warning}</p>}
      </div>

      <div className="h-px bg-border/10" />

      <label className="flex flex-col gap-2">
        <span className="flex items-center justify-between text-[13px] text-text-muted">
          Video URL
          {platform !== 'other' && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: PLATFORM_COLORS[platform], color: PLATFORM_TEXT[platform] }}>{PLATFORM_LABELS[platform]}</span>}
        </span>
        <div className="relative">
          <Link size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none" />
          <input
            id="download-url-input"
            type="url" value={downloadSettings.url}
            onChange={(event) => updateDownloadSettings({ url: event.target.value, customFilename: '' })}
            onKeyDown={(event) => event.key === 'Enter' && handleDownload()}
            placeholder="Paste URL here..." disabled={controlsDisabled}
            className="control-surface w-full h-10 pl-8 pr-10 rounded-md border text-[13px] text-text disabled:opacity-55"
          />
          <button type="button" aria-label="Paste URL from clipboard" onClick={async () => {
            try { updateDownloadSettings({ url: (await navigator.clipboard.readText()).trim(), customFilename: '' }) } catch { /* permission denied */ }
          }} className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded text-text-subtle hover:text-text">
            <ClipboardPaste size={14} />
          </button>
        </div>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between text-[13px] text-text-muted">Filename {titleLoading && <Loader2 size={11} className="animate-spin text-accent" />}</span>
        <input
          type="text" value={downloadSettings.customFilename}
          onChange={(event) => updateDownloadSettings({ customFilename: event.target.value })}
          placeholder={titleLoading ? 'Fetching title...' : 'Optional - title will be used automatically'}
          disabled={controlsDisabled}
          className="control-surface w-full h-10 px-3 rounded-md border text-[13px] text-text disabled:opacity-55"
        />
        {metadataUnavailable && <span role="status" className="text-[11px] text-text-subtle">Title lookup was unavailable. You can still download this URL.</span>}
      </label>

      <div className="h-px bg-border/10" />

      <Select
        label="Sign-in access"
        description="Public videos need no account. Choose a browser only for private or age-restricted media."
        value={downloadSettings.cookieSource}
        onChange={(event) => updateDownloadSettings({ cookieSource: event.target.value as DownloadCookieSource })}
        options={COOKIE_OPTIONS}
        disabled={controlsDisabled}
      />
      {downloadSettings.cookieSource !== 'none' && (
        <div className="info-surface flex gap-2 rounded-lg p-3 text-[11px] text-text-muted leading-relaxed">
          <ShieldCheck size={14} className="text-success flex-shrink-0 mt-0.5" />
          Cookies are read locally for this request. IMGer never exports or stores their contents.
        </div>
      )}

      {!downloadSettings.audioOnly && <Select label="Quality" value={downloadSettings.quality} onChange={(event) => updateDownloadSettings({ quality: event.target.value as typeof downloadSettings.quality })} options={QUALITY_OPTIONS} disabled={controlsDisabled} />}
      <div className={cn(controlsDisabled && 'opacity-50 pointer-events-none')}>
        <Toggle label="Audio only" description="Extract audio as MP3" checked={downloadSettings.audioOnly} onChange={(value) => updateDownloadSettings({ audioOnly: value })} />
      </div>
      {isTikTok && <div className={cn('info-surface rounded-lg p-3', controlsDisabled && 'opacity-50 pointer-events-none')}>
        <Toggle label="No watermark" description="Prefer a watermark-free stream when available" checked={downloadSettings.noWatermark} onChange={(value) => updateDownloadSettings({ noWatermark: value })} />
      </div>}

      <button
        onClick={canDownload ? handleDownload : !outputDir ? handlePickFolder : undefined}
        disabled={Boolean(outputDir && !canDownload)}
        className={cn('w-full min-h-11 flex items-center justify-center gap-2 rounded-[10px] text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent', canDownload || !outputDir ? 'primary-action-surface cursor-pointer' : 'bg-white/8 text-text-subtle cursor-not-allowed')}
      >
        {isDownloading ? <><Loader2 size={14} className="animate-spin" /> Downloading...</>
          : !outputDir ? <><FolderOpen size={14} /> Choose save folder first</>
          : downloadSettings.audioOnly ? <><Music size={14} /> Download audio</>
          : isTikTok && downloadSettings.noWatermark ? <><Droplets size={14} /> Download without watermark</>
          : <><Download size={14} /> Download video</>}
      </button>
    </div>
  )
}
