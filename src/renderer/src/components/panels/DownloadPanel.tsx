import React, { useEffect, useRef, useState } from 'react'
import { Download, Link, Loader2, Music, Droplets, FolderOpen, ClipboardPaste } from 'lucide-react'
import { Select } from '../ui/Select'
import { Toggle } from '../ui/Toggle'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'
import type { DownloadPlatform } from '../../types'

const QUALITY_OPTIONS = [
  { value: 'best',  label: 'Best available' },
  { value: '1080p', label: '1080p Full HD' },
  { value: '720p',  label: '720p HD' },
  { value: '480p',  label: '480p SD' },
  { value: '360p',  label: '360p Low' },
]

const PLATFORM_LABELS: Record<DownloadPlatform, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  other: 'Web',
}

const PLATFORM_COLORS: Record<DownloadPlatform, string> = {
  youtube:   'rgba(255, 0, 0, 0.2)',
  tiktok:    'rgba(0, 242, 234, 0.15)',
  instagram: 'rgba(225, 48, 108, 0.2)',
  other:     'rgba(255,255,255,0.07)',
}

const PLATFORM_TEXT: Record<DownloadPlatform, string> = {
  youtube:   '#FF6B6B',
  tiktok:    '#00F2EA',
  instagram: '#E1306C',
  other:     '#B4B8D8',
}

export const DownloadPanel: React.FC = () => {
  const { downloadSettings, updateDownloadSettings, outputDir, setOutputDir, addDownload, updateDownload } = useAppStore()
  const [platform, setPlatform] = useState<DownloadPlatform>('other')
  const [titleLoading, setTitleLoading] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const detectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cleanupRef = useRef<Array<() => void>>([])

  // Auto-detect platform + fetch title as user types
  useEffect(() => {
    if (detectTimer.current) clearTimeout(detectTimer.current)
    const url = downloadSettings.url.trim()
    if (!url) { setPlatform('other'); updateDownloadSettings({ customFilename: '' }); return }

    // Clear stale filename immediately so fieldsDisabled kicks in while we fetch
    updateDownloadSettings({ customFilename: '' })
    setThumbnailUrl('')

    detectTimer.current = setTimeout(async () => {
      try {
        const p = await window.api.detectPlatform(url) as DownloadPlatform
        setPlatform(p)
        setTitleLoading(true)
        const info = await window.api.fetchVideoInfo(url)
        if (info.title) updateDownloadSettings({ customFilename: info.title })
        if (info.thumbnail) setThumbnailUrl(info.thumbnail)
        setTitleLoading(false)
      } catch { setTitleLoading(false) }
    }, 600)

    return () => { if (detectTimer.current) clearTimeout(detectTimer.current) }
  }, [downloadSettings.url]) // eslint-disable-line react-hooks/exhaustive-deps

  // Wire up progress + done events once
  useEffect(() => {
    const offProgress = window.api.onDownloadProgress(({ id, percent, speed }) => {
      updateDownload(id, { progress: percent, speed, status: 'downloading' })
    })
    const offDone = window.api.onDownloadDone(({ id, outPath, title, error }) => {
      updateDownload(id, {
        status: error ? 'error' : 'done',
        outputPath: outPath,
        title: title || '',
        error,
        progress: 100,
      })
    })
    cleanupRef.current = [offProgress, offDone]
    return () => cleanupRef.current.forEach((fn) => fn())
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleDownload = async () => {
    const url = downloadSettings.url.trim()
    if (!url || !outputDir || isDownloading) return

    const id = `dl-${Date.now()}`
    addDownload({
      id,
      url,
      platform,
      title: downloadSettings.customFilename || url,
      thumbnail: thumbnailUrl || undefined,
      status: 'downloading',
      progress: 0,
      speed: '',
    })

    setIsDownloading(true)
    try {
      await window.api.startDownload(id, url, {
        quality: downloadSettings.audioOnly ? 'best' : downloadSettings.quality,
        noWatermark: downloadSettings.noWatermark,
        audioOnly: downloadSettings.audioOnly,
        customFilename: downloadSettings.customFilename || undefined,
      }, outputDir)
    } finally {
      setIsDownloading(false)
      updateDownloadSettings({ url: '', customFilename: '' })
      setPlatform('other')
      setThumbnailUrl('')
    }
  }

  const handlePickFolder = async () => {
    const dir = await window.api.selectOutputFolder()
    if (dir) setOutputDir(dir)
  }

  const isTikTok = platform === 'tiktok'
  const fieldsDisabled = isDownloading || (!!downloadSettings.url.trim() && !downloadSettings.customFilename)
  const canDownload = !!downloadSettings.url.trim() && !!outputDir && !isDownloading && !fieldsDisabled

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="text-[15px] font-semibold text-text">Download</h3>
        <p className="text-[13px] text-text-muted mt-1">YouTube · TikTok · Instagram · and more</p>
      </div>

      <div className="h-px bg-border" />

      {/* URL input */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-text-muted">Video URL</span>
          {platform !== 'other' && (
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: PLATFORM_COLORS[platform], color: PLATFORM_TEXT[platform] }}
            >
              {PLATFORM_LABELS[platform]}
            </span>
          )}
        </div>
        <div className="relative">
          <Link size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-subtle pointer-events-none" />
          <input
            type="url"
            value={downloadSettings.url}
            onChange={(e) => updateDownloadSettings({ url: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && handleDownload()}
            placeholder="Paste URL here…"
            disabled={isDownloading}
            className="w-full h-9 pl-8 pr-9 rounded-md text-[13px] text-text disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'rgba(20,25,38,0.75)', border: '1px solid rgba(255,255,255,0.12)' }}
          />
          <button
            onClick={async () => {
              try {
                const text = await navigator.clipboard.readText()
                if (text) updateDownloadSettings({ url: text.trim() })
              } catch { /* clipboard permission denied */ }
            }}
            title="Paste from clipboard"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center rounded text-text-subtle hover:text-text transition-colors"
          >
            <ClipboardPaste size={13} />
          </button>
        </div>
      </div>

      {/* Title / filename */}
      <div className={cn('flex flex-col gap-1.5', fieldsDisabled && 'opacity-50')}>
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-text-muted">Filename</span>
          {titleLoading && <Loader2 size={11} className="animate-spin text-accent" />}
        </div>
        <input
          type="text"
          value={downloadSettings.customFilename}
          onChange={(e) => updateDownloadSettings({ customFilename: e.target.value })}
          placeholder={titleLoading ? 'Fetching title…' : 'Auto-detected from video'}
          disabled={titleLoading}
          className="w-full h-9 px-3 rounded-md text-[13px] text-text disabled:cursor-not-allowed"
          style={{ background: 'rgba(20,25,38,0.75)', border: '1px solid rgba(255,255,255,0.12)' }}
        />
      </div>

      <div className="h-px bg-border" />

      {/* Quality — hidden when audio only */}
      {!downloadSettings.audioOnly && (
        <div className={cn(fieldsDisabled && 'opacity-50 pointer-events-none')}>
          <Select
            label="Quality"
            value={downloadSettings.quality}
            onChange={(e) => updateDownloadSettings({ quality: e.target.value as typeof downloadSettings.quality })}
            options={QUALITY_OPTIONS}
            disabled={fieldsDisabled}
          />
        </div>
      )}

      {/* Audio only */}
      <div className={cn(fieldsDisabled && 'opacity-50 pointer-events-none')}>
        <Toggle
          label="Audio only"
          description="Extract audio as MP3"
          checked={downloadSettings.audioOnly}
          onChange={(v) => updateDownloadSettings({ audioOnly: v })}
        />
      </div>

      {/* No watermark — TikTok only */}
      {isTikTok && (
        <div
          className={cn('rounded-lg p-3 transition-all', fieldsDisabled && 'opacity-50 pointer-events-none')}
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)' }}
        >
          <Toggle
            label="No watermark"
            description="Download TikTok video without watermark"
            checked={downloadSettings.noWatermark}
            onChange={(v) => updateDownloadSettings({ noWatermark: v })}
          />
        </div>
      )}

      {/* Download button */}
      <button
        onClick={canDownload ? handleDownload : !outputDir ? handlePickFolder : undefined}
        disabled={!!outputDir && !canDownload}
        className={cn(
          'w-full h-10 flex items-center justify-center gap-2 rounded-lg text-[14px] font-semibold transition-colors',
          canDownload
            ? 'bg-accent hover:bg-accent-hover text-white cursor-pointer'
            : !outputDir
              ? 'bg-accent hover:bg-accent-hover text-white cursor-pointer'
              : 'bg-white/8 text-text-subtle cursor-not-allowed'
        )}
      >
        {isDownloading ? (
          <><Loader2 size={14} className="animate-spin" /> Downloading…</>
        ) : !outputDir ? (
          <><FolderOpen size={14} /> Choose save folder first</>
        ) : downloadSettings.audioOnly ? (
          <><Music size={14} /> Download audio</>
        ) : isTikTok && downloadSettings.noWatermark ? (
          <><Droplets size={14} /> Download (no watermark)</>
        ) : (
          <><Download size={14} /> Download video</>
        )}
      </button>
    </div>
  )
}
