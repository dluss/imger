import React, { useRef, useEffect, useState } from 'react'
import { Download, CheckCircle2, XCircle, FolderOpen, Trash2, X } from 'lucide-react'
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useAppStore } from '../store/useAppStore'
import type { DownloadItem } from '../types'

// ─── Constants ────────────────────────────────────────────────
const PLATFORM_COLORS: Record<string, string> = {
  youtube:   '#FF4444',
  tiktok:    '#00F2EA',
  instagram: '#C13584',
  other:     '#7878A8',
}
const PLATFORM_LABELS: Record<string, string> = {
  youtube:   'YouTube',
  tiktok:    'TikTok',
  instagram: 'Instagram',
  other:     'Video',
}

// ─── Progress Ring ────────────────────────────────────────────
const ProgressRing: React.FC<{
  progress: number
  color: string
  status: DownloadItem['status']
  size?: number
}> = ({ progress, color, status, size = 220 }) => {
  const sw = 5
  const r = (size - sw) / 2
  const circ = 2 * Math.PI * r
  const offset = circ * (1 - Math.max(0, Math.min(100, progress)) / 100)
  const ringColor =
    status === 'done'  ? '#22c55e' :
    status === 'error' ? '#ef4444' : color

  return (
    <svg
      width={size}
      height={size}
      className="absolute inset-0"
      overflow="visible"
      style={{ transform: 'rotate(-90deg)' }}
    >
      {/* Track */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke="rgba(255,255,255,0.07)"
        strokeWidth={sw}
      />
      {/* Glow track (faint) */}
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={ringColor}
        strokeWidth={1}
        opacity={0.12}
      />
      {/* Progress arc */}
      <motion.circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none"
        stroke={ringColor}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeDasharray={circ}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={{ filter: `drop-shadow(0 0 10px ${ringColor}90)` }}
      />
    </svg>
  )
}

// ─── Orbiting Particle ────────────────────────────────────────
const OrbitParticle: React.FC<{
  startAngle: number
  radius: number
  duration: number
  color: string
  size?: number
}> = ({ startAngle, radius, duration, color, size = 5 }) => (
  <motion.div
    className="absolute"
    style={{ top: '50%', left: '50%', width: 0, height: 0 }}
    animate={{ rotate: [startAngle, startAngle + 360] }}
    transition={{ duration, repeat: Infinity, ease: 'linear' }}
  >
    <div
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: '50%',
        background: color,
        transform: `translateX(${radius}px) translateY(-${size / 2}px)`,
        boxShadow: `0 0 8px 2px ${color}80`,
      }}
    />
  </motion.div>
)

// ─── Burst Particle ───────────────────────────────────────────
const BurstParticle: React.FC<{ angle: number; color: string; distance?: number }> = ({
  angle, color, distance = 130,
}) => {
  const rad = (angle * Math.PI) / 180
  return (
    <motion.div
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: 7,
        height: 7,
        borderRadius: '50%',
        background: color,
        boxShadow: `0 0 10px 3px ${color}80`,
        translateX: '-50%',
        translateY: '-50%',
      }}
      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
      animate={{
        x: Math.cos(rad) * distance,
        y: Math.sin(rad) * distance,
        opacity: 0,
        scale: 0.2,
      }}
      transition={{ duration: 0.9, ease: [0.2, 0.8, 0.4, 1] }}
    />
  )
}

// ─── Active Download Card ─────────────────────────────────────
const ActiveCard: React.FC<{ item: DownloadItem; onRemove: () => void; outputDir: string }> = ({
  item, onRemove, outputDir,
}) => {
  const cardRef = useRef<HTMLDivElement>(null)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)
  const rotateX = useSpring(useTransform(mouseY, [-140, 140], [10, -10]), { stiffness: 280, damping: 28 })
  const rotateY = useSpring(useTransform(mouseX, [-140, 140], [-10, 10]), { stiffness: 280, damping: 28 })

  const [burst, setBurst] = useState(false)
  const prevStatus = useRef(item.status)

  useEffect(() => {
    if (prevStatus.current !== 'done' && item.status === 'done') {
      setBurst(true)
      const t = setTimeout(() => setBurst(false), 1000)
      return () => clearTimeout(t)
    }
    prevStatus.current = item.status
  }, [item.status])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    mouseX.set(e.clientX - rect.left - rect.width / 2)
    mouseY.set(e.clientY - rect.top - rect.height / 2)
  }
  const handleMouseLeave = () => { mouseX.set(0); mouseY.set(0) }

  const color = PLATFORM_COLORS[item.platform] ?? PLATFORM_COLORS.other
  const RING = 220
  const isDownloading = item.status === 'downloading'
  const isDone = item.status === 'done'
  const isError = item.status === 'error'
  const isWaiting = item.status === 'idle' || item.status === 'checking'

  return (
    <div style={{ perspective: '900px' }}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        initial={{ opacity: 0, scale: 0.88, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.88, y: 24 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex flex-col items-center gap-7 px-14 pt-12 pb-10 rounded-3xl select-none w-[340px]"
        style={{
          rotateX, rotateY,
          background: 'rgba(10,13,22,0.82)',
          border: '1px solid rgba(255,255,255,0.09)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          boxShadow: `0 0 80px ${color}18, 0 24px 60px rgba(0,0,0,0.5)`,
        } as React.CSSProperties}
      >
        {/* Thumbnail background — z-0, never overlaps content */}
        {item.thumbnail && (
          <div className="pointer-events-none absolute inset-0 rounded-3xl overflow-hidden" style={{ zIndex: 0 }}>
            <img
              src={item.thumbnail}
              className="absolute inset-0 w-full h-full object-cover"
              style={{ filter: 'blur(28px) saturate(0.5) brightness(0.3)', transform: 'scale(1.15)' }}
            />
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to bottom, rgba(10,13,22,0.3) 0%, rgba(10,13,22,0.6) 50%, rgba(10,13,22,0.88) 100%)',
              }}
            />
          </div>
        )}

        {/* Ambient glow — z-0 */}
        <div
          className="pointer-events-none absolute inset-0 rounded-3xl"
          style={{ zIndex: 0, background: `radial-gradient(ellipse at 50% 30%, ${color}14 0%, transparent 65%)` }}
        />

        {/* Ring + particles container — z-10 keeps all content above backgrounds */}
        <div className="relative" style={{ zIndex: 10, width: RING, height: RING }}>
          <ProgressRing
            progress={item.progress}
            color={color}
            status={item.status}
            size={RING}
          />

          {/* Orbiting particles while downloading */}
          <AnimatePresence>
            {isDownloading && (
              <>
                {[0, 60, 120, 180, 240, 300].map((angle, i) => (
                  <motion.div
                    key={angle}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: i * 0.08 }}
                  >
                    <OrbitParticle
                      startAngle={angle}
                      radius={RING / 2 + 14}
                      duration={3 + i * 0.15}
                      color={color}
                    />
                  </motion.div>
                ))}
              </>
            )}
          </AnimatePresence>

          {/* Completion burst */}
          <AnimatePresence>
            {burst && Array.from({ length: 14 }).map((_, i) => (
              <BurstParticle
                key={i}
                angle={i * (360 / 14)}
                color={i % 2 === 0 ? color : '#22c55e'}
              />
            ))}
          </AnimatePresence>

          {/* Center content */}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <AnimatePresence mode="wait">
              {isDone ? (
                <motion.div
                  key="done"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                >
                  <CheckCircle2 size={46} className="text-success" strokeWidth={1.5} />
                </motion.div>
              ) : isError ? (
                <motion.div key="error" initial={{ scale: 0 }} animate={{ scale: 1 }}>
                  <XCircle size={46} className="text-danger" strokeWidth={1.5} />
                </motion.div>
              ) : isWaiting ? (
                <motion.div
                  key="waiting"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Download size={38} strokeWidth={1.5} style={{ color }} />
                </motion.div>
              ) : (
                <motion.div key="progress" className="flex flex-col items-center gap-1">
                  <span
                    className="text-4xl font-bold tabular-nums"
                    style={{ color: 'white', lineHeight: 1 }}
                  >
                    {Math.round(item.progress)}
                    <span className="text-xl text-text-muted font-normal">%</span>
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Platform label dot */}
            <div className="flex items-center gap-1.5 mt-1">
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: color, boxShadow: `0 0 6px ${color}` }}
              />
              <span className="text-[11px] text-text-subtle">
                {PLATFORM_LABELS[item.platform] ?? 'Video'}
              </span>
            </div>
          </div>
        </div>

        {/* Title + status */}
        <div className="relative flex flex-col items-center gap-1 text-center w-full" style={{ zIndex: 10 }}>
          <p className="text-[14px] font-semibold text-text leading-snug line-clamp-2 break-all w-full">
            {item.title || item.url}
          </p>

          {/* Fixed-height slot — prevents card resize between states */}
          <div className="h-4 flex items-center justify-center w-full overflow-hidden">
            <AnimatePresence mode="wait">
              {isDownloading && item.speed ? (
                <motion.p
                  key="speed"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className="text-[12px] text-text-muted"
                >
                  {item.speed}/s
                </motion.p>
              ) : isDone && item.outputPath ? (
                <motion.p
                  key="path"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[11px] text-text-subtle font-mono truncate max-w-full"
                >
                  {item.outputPath.replace(/.*[/\\]/, '')}
                </motion.p>
              ) : isError ? (
                <motion.p
                  key="err"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-[12px] text-danger"
                >
                  {item.error ?? 'Download failed'}
                </motion.p>
              ) : isWaiting ? (
                <motion.p
                  key="wait"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ duration: 1.8, repeat: Infinity }}
                  className="text-[12px] text-text-subtle"
                >
                  Preparing…
                </motion.p>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        {/* Actions */}
        <div className="relative flex items-center gap-3" style={{ zIndex: 10 }}>
          {(isDone || isError) ? (
            <>
              {isDone && (item.outputPath || outputDir) && (
                <button
                  onClick={() =>
                    window.api.openOutputFolder(
                      item.outputPath
                        ? item.outputPath.replace(/[/\\][^/\\]+$/, '')
                        : outputDir
                    )
                  }
                  className="flex items-center gap-2 h-9 px-5 rounded-xl text-[13px] font-semibold transition-all hover:opacity-90 whitespace-nowrap"
                  style={{
                    background: 'rgba(255,255,255,0.92)',
                    color: '#0d1117',
                  }}
                >
                  <FolderOpen size={14} />
                  Open Folder
                </button>
              )}
              <button
                onClick={onRemove}
                className="flex items-center gap-2 h-9 px-4 rounded-xl text-[13px] text-text hover:text-white transition-colors whitespace-nowrap"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)' }}
              >
                <X size={13} />
                Close
              </button>
            </>
          ) : (
            <button
              onClick={onRemove}
              className="flex items-center gap-2 h-9 px-4 rounded-xl text-[13px] text-text hover:text-white transition-colors"
              style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)' }}
            >
              <X size={13} />
              Cancel
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}

// ─── History Pill ─────────────────────────────────────────────
const HistoryPill: React.FC<{ item: DownloadItem; onRemove: () => void }> = ({
  item, onRemove,
}) => {
  const color = PLATFORM_COLORS[item.platform] ?? PLATFORM_COLORS.other
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      className="flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-full text-[12px]"
      style={{
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.09)',
        maxWidth: 200,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
        style={{ background: color }}
      />
      <span className="text-text-muted truncate flex-1">
        {item.title || PLATFORM_LABELS[item.platform]}
      </span>
      {item.status === 'done' && (
        <CheckCircle2 size={11} className="text-success flex-shrink-0" />
      )}
      {item.status === 'error' && (
        <XCircle size={11} className="text-danger flex-shrink-0" />
      )}
      <button
        onClick={onRemove}
        className="w-5 h-5 flex items-center justify-center rounded-full text-text-subtle hover:text-danger hover:bg-danger/10 transition-colors flex-shrink-0"
      >
        <Trash2 size={10} />
      </button>
    </motion.div>
  )
}

// ─── Empty State ──────────────────────────────────────────────
const EmptyState: React.FC = () => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -12 }}
    transition={{ duration: 0.35 }}
    className="flex flex-col items-center gap-4"
  >
    <motion.div
      animate={{ y: [0, -8, 0] }}
      transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
      className="relative"
    >
      <div
        className="w-20 h-20 rounded-3xl flex items-center justify-center"
        style={{
          background: 'rgba(91,109,245,0.10)',
          border: '1px solid rgba(91,109,245,0.20)',
          boxShadow: '0 0 40px rgba(91,109,245,0.12)',
        }}
      >
        <Download size={32} strokeWidth={1.4} className="text-accent" />
      </div>
      {/* Pulse rings */}
      {[1, 2].map((i) => (
        <motion.div
          key={i}
          className="absolute inset-0 rounded-3xl"
          style={{ border: '1px solid rgba(91,109,245,0.25)' }}
          animate={{ scale: [1, 1.6, 1.6], opacity: [0.5, 0, 0] }}
          transition={{ duration: 2.5, repeat: Infinity, delay: i * 0.8, ease: 'easeOut' }}
        />
      ))}
    </motion.div>
    <div className="text-center">
      <p className="text-[15px] font-semibold text-text">Paste a URL to start downloading</p>
      <p className="text-[13px] text-text-muted mt-1">YouTube · TikTok · Instagram · and more</p>
    </div>
  </motion.div>
)

// ─── Main View ────────────────────────────────────────────────
export const DownloadView: React.FC = () => {
  const { downloads, removeDownload, outputDir } = useAppStore()

  // The active item: prefer currently downloading, else most recent
  const active =
    downloads.find((d) => d.status === 'downloading' || d.status === 'checking') ??
    (downloads.length > 0 ? downloads[0] : null)

  const history = downloads.filter((d) => d.id !== active?.id)

  return (
    <div className="flex-1 h-full flex flex-col items-center justify-center gap-8 p-8 min-h-0 overflow-hidden">
      {/* Main area */}
      <AnimatePresence mode="wait">
        {!active ? (
          <EmptyState key="empty" />
        ) : (
          <ActiveCard
            key={active.id}
            item={active}
            onRemove={() => removeDownload(active.id)}
            outputDir={outputDir}
          />
        )}
      </AnimatePresence>

      {/* History pills */}
      <AnimatePresence>
        {history.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="flex flex-wrap justify-center gap-2 max-w-xl"
          >
            {history.slice(0, 6).map((item) => (
              <HistoryPill
                key={item.id}
                item={item}
                onRemove={() => removeDownload(item.id)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
