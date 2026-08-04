import React from 'react'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileVideo2,
  FolderOpen,
  Link2,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import type { DownloadItem } from '../types'

const PLATFORM_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  other: 'Web video',
}

const outputName = (path?: string): string => path?.replace(/.*[/\\]/, '') ?? ''

const stageLabel = (item: DownloadItem): string => {
  if (item.status === 'done') return 'Saved'
  if (item.status === 'error') return 'Needs attention'
  if (item.phase === 'processing') return 'Finalizing file'
  if (item.phase === 'video') return 'Downloading video'
  if (item.phase === 'audio') return 'Downloading audio'
  if (item.status === 'checking' || !item.phase) return 'Preparing source'
  return 'Downloading media'
}

interface ActiveCardProps {
  item: DownloadItem
  outputDir: string
  onRemove: () => void
  onCancel: () => void
  onRetry: () => void
}

const ActiveCard: React.FC<ActiveCardProps> = ({ item, outputDir, onRemove, onCancel, onRetry }) => {
  const reduceMotion = useReducedMotion()
  const isDownloading = item.status === 'downloading' || item.status === 'checking'
  const isDone = item.status === 'done'
  const isError = item.status === 'error'
  const percent = Math.max(0, Math.min(100, item.progress))
  const platform = PLATFORM_LABELS[item.platform] ?? PLATFORM_LABELS.other

  const openFolder = () => {
    const directory = item.outputPath
      ? item.outputPath.replace(/[/\\][^/\\]+$/, '')
      : outputDir
    if (directory) void window.api.openOutputFolder(directory)
  }

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="relative w-full max-w-[440px] overflow-hidden rounded-2xl border border-white/10 bg-[rgba(14,14,17,.86)] shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_28px_80px_rgba(0,0,0,.34)] backdrop-blur-2xl"
      aria-live="polite"
    >
      <div className="relative h-[188px] overflow-hidden bg-[#111114]">
        {item.thumbnail ? (
          <img
            src={item.thumbnail}
            alt=""
            className="absolute inset-0 h-full w-full object-cover grayscale contrast-[1.08] brightness-[.66]"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 72% 18%, rgba(255,255,255,.13), transparent 26%), linear-gradient(145deg, #1b1b1f 0%, #0b0b0e 68%)',
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e11] via-black/10 to-black/20" />

        {!item.thumbnail && (
          <FileVideo2
            aria-hidden="true"
            size={68}
            strokeWidth={1}
            className="absolute right-7 top-1/2 -translate-y-1/2 text-white/14"
          />
        )}

        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-lg border border-white/12 bg-black/35 px-2.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-md">
          {isDone ? <Check size={12} /> : isError ? <X size={12} /> : <Download size={12} />}
          {platform}
        </div>

        <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[.12em] text-white/55">{stageLabel(item)}</p>
            <p className="mt-1 text-[13px] text-white/78">
              {isDownloading && item.speed ? item.speed : isDone ? 'Ready to use' : isError ? 'Download stopped' : 'Connecting'}
            </p>
          </div>
          {isDone ? (
            <CheckCircle2 size={43} strokeWidth={1.35} className="text-[#ecece9]" />
          ) : isError ? (
            <XCircle size={43} strokeWidth={1.35} className="text-[#a3a3a7]" />
          ) : (
            <p className="text-[42px] font-semibold leading-none tracking-[-.06em] text-[#f0f0ec] tabular-nums">
              {Math.round(percent)}<span className="ml-1 text-[17px] font-normal tracking-normal text-white/50">%</span>
            </p>
          )}
        </div>
      </div>

      <div className="p-5">
        <p className="line-clamp-2 break-words text-[15px] font-semibold leading-[1.4] text-text">
          {item.title || item.url}
        </p>

        <div className="mt-4">
          <div
            className="h-1 overflow-hidden rounded-full bg-white/8"
            role="progressbar"
            aria-label="Download progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
          >
            <motion.div
              className="h-full rounded-full bg-[#ecece9]"
              initial={false}
              animate={{ width: `${percent}%` }}
              transition={{ duration: reduceMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          <div className="mt-2.5 flex min-h-5 items-center justify-between gap-3 text-[11px] text-text-subtle">
            <span className="truncate font-mono">
              {isDone && item.outputPath
                ? outputName(item.outputPath)
                : isError
                  ? item.error ?? 'The download could not be completed.'
                  : stageLabel(item)}
            </span>
            {isDownloading && item.eta && <span className="shrink-0 tabular-nums">ETA {item.eta}</span>}
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          {isDone && (item.outputPath || outputDir) && (
            <button
              type="button"
              onClick={openFolder}
              className="flex h-10 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-4 text-[13px] font-semibold text-[#111114] transition-transform hover:bg-accent-hover active:translate-y-px"
            >
              <FolderOpen size={14} />
              Open folder
            </button>
          )}
          {isError && (
            <button
              type="button"
              onClick={onRetry}
              className="flex h-10 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-accent px-4 text-[13px] font-semibold text-[#111114] transition-transform hover:bg-accent-hover active:translate-y-px"
            >
              <RotateCcw size={14} />
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={isDownloading ? onCancel : onRemove}
            className="flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-white/12 bg-white/6 px-4 text-[13px] text-text-muted transition-colors hover:bg-white/10 hover:text-text active:translate-y-px"
          >
            <X size={13} />
            {isDownloading ? 'Cancel' : 'Close'}
          </button>
        </div>
      </div>
    </motion.article>
  )
}

const HistoryCard: React.FC<{ item: DownloadItem; onRemove: () => void }> = ({ item, onRemove }) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.97 }}
    className="flex min-w-0 items-center gap-3 rounded-xl border border-white/9 bg-white/[.035] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.035)]"
  >
    <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded-lg bg-white/6">
      {item.thumbnail ? (
        <img src={item.thumbnail} alt="" className="h-full w-full object-cover grayscale brightness-75" />
      ) : (
        <FileVideo2 size={16} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-text-subtle" />
      )}
    </div>
    <div className="min-w-0 flex-1">
      <p className="truncate text-[12px] font-medium text-text-muted">{item.title || PLATFORM_LABELS[item.platform]}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-text-subtle">
        {item.status === 'done' ? <CheckCircle2 size={10} /> : <XCircle size={10} />}
        {item.status === 'done' ? 'Saved' : 'Failed'}
      </p>
    </div>
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${item.title || 'download'} from history`}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-white/8 hover:text-text"
    >
      <Trash2 size={12} />
    </button>
  </motion.div>
)

const EmptyState: React.FC<{ onEnterUrl: () => void }> = ({ onEnterUrl }) => {
  const reduceMotion = useReducedMotion()

  return (
    <motion.section
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="download-empty-state"
      aria-labelledby="download-empty-title"
    >
      <div className="download-empty-visual" aria-hidden="true">
        <div className="download-empty-link">
          <Link2 size={25} strokeWidth={1.45} />
        </div>
        <div className="download-empty-path"><span /></div>
        <div className="download-empty-file">
          <FileVideo2 size={39} strokeWidth={1.2} />
          <span>MP4</span>
        </div>
      </div>

      <div className="download-empty-copy">
        <h2 id="download-empty-title">Paste a link. Keep the media.</h2>
        <p>Start with a public YouTube, TikTok, Instagram, or supported video URL.</p>
      </div>

      <button type="button" className="download-empty-action" onClick={onEnterUrl}>
        Enter a video URL
        <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
      </button>
    </motion.section>
  )
}

export const DownloadView: React.FC = () => {
  const downloads = useAppStore((state) => state.downloads)
  const removeDownload = useAppStore((state) => state.removeDownload)
  const outputDir = useAppStore((state) => state.outputDir)
  const updateDownloadSettings = useAppStore((state) => state.updateDownloadSettings)

  const active =
    downloads.find((download) => download.status === 'downloading' || download.status === 'checking') ??
    downloads[0] ??
    null
  const history = downloads.filter((download) => download.id !== active?.id)

  const focusUrlInput = () => {
    const input = document.getElementById('download-url-input') as HTMLInputElement | null
    input?.focus()
    input?.select()
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-auto p-6">
      <AnimatePresence mode="wait">
        {!active ? (
          <EmptyState key="empty" onEnterUrl={focusUrlInput} />
        ) : (
          <ActiveCard
            key={active.id}
            item={active}
            outputDir={outputDir}
            onRemove={() => removeDownload(active.id)}
            onCancel={() => {
              void window.api.cancelDownload(active.id)
              removeDownload(active.id)
            }}
            onRetry={() => updateDownloadSettings({
              url: active.url,
              customFilename: active.title === active.url ? '' : active.title,
            })}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {history.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="grid w-full max-w-[560px] grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {history.slice(0, 6).map((item) => (
              <HistoryCard key={item.id} item={item} onRemove={() => removeDownload(item.id)} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
