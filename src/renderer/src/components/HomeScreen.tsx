import React, { useEffect, useRef, useState } from 'react'
import { motion, useAnimationFrame } from 'framer-motion'
import {
  Minimize2, Crop, RefreshCw, Tag, Film, ArrowDownToLine, LayoutGrid,
  Wand2, Layers, Sliders, Play, Scissors, Zap, Image, Video, Files,
  type LucideIcon,
} from 'lucide-react'
import iconUrl from '../assets/icon.png'
import { useAppStore } from '../store/useAppStore'
import { createFileItem } from '../lib/utils'

// ─── Scan ring: pulses outward from center ────────────────────
const ScanRing: React.FC<{ delay: number; radius: number }> = ({ delay, radius }) => (
  <motion.div
    className="absolute rounded-full pointer-events-none"
    style={{
      width: radius * 2,
      height: radius * 2,
      border: '1px solid rgba(91,109,245,0.45)',
      left: '50%',
      top: '50%',
      translateX: '-50%',
      translateY: '-50%',
    }}
    animate={{ scale: [0.55, 2.0], opacity: [0.5, 0] }}
    transition={{ duration: 3.4, delay, repeat: Infinity, ease: 'easeOut' }}
  />
)

// ─── Animated counter ─────────────────────────────────────────
const Counter: React.FC<{ to: number; suffix?: string }> = ({ to, suffix = '' }) => {
  const [val, setVal] = useState(0)
  const startTime = useRef<number | null>(null)

  useAnimationFrame((t) => {
    if (startTime.current === null) startTime.current = t
    const elapsed = t - startTime.current
    const progress = Math.min(elapsed / 1800, 1)
    const ease = 1 - Math.pow(1 - progress, 3)
    setVal(Math.round(to * ease))
    if (progress >= 1) startTime.current = null
  })

  return <span>{val}{suffix}</span>
}

// ─── Text that cycles through items ──────────────────────────
const CycleText: React.FC<{ items: string[]; interval?: number }> = ({ items, interval = 1400 }) => {
  const [idx, setIdx] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % items.length), interval)
    return () => clearInterval(t)
  }, [items, interval])
  return (
    <motion.span
      key={idx}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
    >
      {items[idx]}
    </motion.span>
  )
}

// ─── Floating feature card ────────────────────────────────────
interface CardProps {
  icon: React.ReactNode
  label: string
  preview: React.ReactNode
  x: number
  y: number
  floatY: number
  floatDuration: number
  delay?: number
}

const FeatureCard: React.FC<CardProps> = ({ icon, label, preview, x, y, floatY, floatDuration, delay = 0 }) => (
  <motion.div
    className="absolute pointer-events-none"
    style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
    initial={{ opacity: 0, scale: 0.75 }}
    animate={{ opacity: 1, scale: 1, y: [0, -floatY, 0] }}
    transition={{
      opacity: { duration: 0.55, delay: delay + 0.5 },
      scale:   { duration: 0.55, delay: delay + 0.5, ease: [0.34, 1.4, 0.64, 1] },
      y: { duration: floatDuration, repeat: Infinity, ease: 'easeInOut', delay },
    }}
  >
    <div
      className="rounded-xl border px-3 py-2.5 flex items-center gap-2.5 min-w-[148px]"
      style={{
        background: 'rgba(10,13,22,0.76)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderColor: 'rgba(91,109,245,0.22)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}
    >
      <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: 'rgba(91,109,245,0.14)' }}>
        <div className="text-accent">{icon}</div>
      </div>
      <div>
        <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider leading-none mb-1">
          {label}
        </p>
        <div className="text-[12px] font-semibold text-text leading-none">{preview}</div>
      </div>
    </div>
  </motion.div>
)

// ─── Ambient floating icon particle ──────────────────────────
const FloatingIconParticle: React.FC<{
  Icon: LucideIcon
  x: number
  y: number
  size: number
  opacity: number
  duration: number
  floatY: number
  delay: number
}> = ({ Icon, x, y, size, opacity, duration, floatY, delay }) => (
  <motion.div
    className="absolute pointer-events-none"
    style={{ left: `${x}%`, top: `${y}%`, color: 'rgba(91,109,245,1)' }}
    initial={{ opacity: 0 }}
    animate={{ opacity, y: [0, -floatY, 0] }}
    transition={{
      opacity: { duration: 1.4, delay: delay + 0.6 },
      y: { duration, repeat: Infinity, ease: 'easeInOut', delay },
    }}
  >
    <Icon size={size} strokeWidth={1.5} />
  </motion.div>
)

// ─── Particle definitions ─────────────────────────────────────
const PARTICLES: Array<{
  Icon: LucideIcon; x: number; y: number; size: number
  opacity: number; duration: number; floatY: number; delay: number
}> = [
  { Icon: Wand2,    x: 7,  y: 13, size: 18, opacity: 0.08, duration: 9.2,  floatY: 12, delay: 0.3 },
  { Icon: Layers,   x: 85, y: 10, size: 16, opacity: 0.07, duration: 11.1, floatY: 10, delay: 1.0 },
  { Icon: Sliders,  x: 10, y: 74, size: 20, opacity: 0.08, duration: 8.7,  floatY: 14, delay: 0.8 },
  { Icon: Play,     x: 78, y: 70, size: 22, opacity: 0.07, duration: 10.3, floatY: 11, delay: 2.0 },
  { Icon: Scissors, x: 4,  y: 44, size: 16, opacity: 0.07, duration: 12.5, floatY: 9,  delay: 1.5 },
  { Icon: Zap,      x: 90, y: 34, size: 18, opacity: 0.09, duration: 7.8,  floatY: 13, delay: 0.5 },
  { Icon: Image,    x: 57, y: 5,  size: 16, opacity: 0.07, duration: 13.2, floatY: 8,  delay: 3.0 },
  { Icon: Video,    x: 17, y: 88, size: 18, opacity: 0.08, duration: 9.6,  floatY: 12, delay: 2.3 },
  { Icon: Film,     x: 73, y: 84, size: 16, opacity: 0.07, duration: 11.8, floatY: 10, delay: 1.7 },
  { Icon: Crop,     x: 38, y: 92, size: 14, opacity: 0.06, duration: 10.0, floatY: 8,  delay: 0.9 },
  { Icon: Tag,      x: 3,  y: 22, size: 15, opacity: 0.06, duration: 14.1, floatY: 9,  delay: 2.8 },
  { Icon: RefreshCw,x: 93, y: 60, size: 18, opacity: 0.07, duration: 8.4,  floatY: 11, delay: 4.0 },
]

// ─── HomeScreen — pure hero presentation ──────────────────────
export const HomeScreen: React.FC = () => {
  const { addFiles, setMode } = useAppStore()

  const handleBrowse = async () => {
    const paths = await window.api.selectFiles()
    if (paths.length === 0) return
    const items = await Promise.all(
      paths.map(async (p) => {
        const item = createFileItem(p)
        try {
          if (!item.isVideo) {
            item.preview = await window.api.getImagePreview(p)
            const meta = await window.api.getImageMeta(p)
            item.size = meta.size
            item.width = meta.width
            item.height = meta.height
          } else {
            item.preview = await window.api.getVideoThumbnail(p)
            item.size = await window.api.getFileSize(p)
          }
        } catch {}
        return item
      })
    )
    // Switch to a sensible default mode based on what was added
    const firstVideo = items[0]?.isVideo
    setMode(firstVideo ? 'extract' : 'compress')
    addFiles(items)
  }

  return (
  <div className="flex-1 h-full flex flex-col items-center justify-center relative overflow-hidden select-none">

    {/* Ambient icon particles */}
    {PARTICLES.map((p, i) => (
      <FloatingIconParticle key={i} {...p} />
    ))}

    {/* Scan rings */}
    <ScanRing radius={108} delay={0} />
    <ScanRing radius={108} delay={1.1} />
    <ScanRing radius={108} delay={2.2} />

    {/* Ambient glow behind logo */}
    <div
      className="absolute pointer-events-none"
      style={{
        width: 300,
        height: 300,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(91,109,245,0.16) 0%, transparent 70%)',
        filter: 'blur(44px)',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      }}
    />

    {/* Feature cards — top row */}
    <FeatureCard
      icon={<Minimize2 size={14} strokeWidth={2} />}
      label="Compress"
      preview={<><Counter to={87} suffix="%" /> smaller</>}
      x={-252} y={-165} floatY={7} floatDuration={4.2} delay={0}
    />
    <FeatureCard
      icon={<LayoutGrid size={14} strokeWidth={2} />}
      label="Presets"
      preview={<CycleText items={['Instagram · Story', 'YouTube · Thumb', 'Twitter · Banner']} interval={1600} />}
      x={5} y={-208} floatY={8} floatDuration={5.3} delay={0.1}
    />
    <FeatureCard
      icon={<RefreshCw size={14} strokeWidth={2} />}
      label="Convert"
      preview={<CycleText items={['JPEG → WebP', 'PNG → AVIF', 'TIFF → WebP']} />}
      x={155} y={-165} floatY={9} floatDuration={5.1} delay={0.15}
    />

    {/* Feature cards — middle row */}
    <FeatureCard
      icon={<Crop size={14} strokeWidth={2} />}
      label="Resize"
      preview="4K → Full HD"
      x={-298} y={-8} floatY={8} floatDuration={4.8} delay={0.3}
    />
    <FeatureCard
      icon={<Film size={14} strokeWidth={2} />}
      label="Extract"
      preview={<CycleText items={['MP4 → PNG', 'MOV → JPEG', 'MKV → WebP']} interval={1500} />}
      x={182} y={-8} floatY={7} floatDuration={4.5} delay={0.2}
    />

    {/* Feature cards — bottom row */}
    <FeatureCard
      icon={<Tag size={14} strokeWidth={2} />}
      label="Metadata"
      preview={<CycleText items={['Title · Copyright', 'Creator · GPS', 'EXIF · IPTC · XMP']} interval={1800} />}
      x={-252} y={162} floatY={6} floatDuration={5.6} delay={0.45}
    />
    <FeatureCard
      icon={<ArrowDownToLine size={14} strokeWidth={2} />}
      label="Download"
      preview={<CycleText items={['YouTube · 1080p', 'TikTok · MP4', 'Instagram · Reel']} interval={1600} />}
      x={108} y={162} floatY={8} floatDuration={4.9} delay={0.35}
    />

    {/* Central logo + brand */}
    <motion.div
      className="relative z-10 flex flex-col items-center gap-3"
      initial={{ opacity: 0, scale: 0.85, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.7, ease: [0.34, 1.3, 0.64, 1], delay: 0.1 }}
    >
      <motion.img
        src={iconUrl}
        alt="IMGer"
        className="w-[72px] h-[72px] rounded-[18px]"
        animate={{
          boxShadow: [
            '0 12px 44px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08), 0 0 30px rgba(91,109,245,0.12)',
            '0 12px 44px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.09), 0 0 52px rgba(91,109,245,0.28)',
            '0 12px 44px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08), 0 0 30px rgba(91,109,245,0.12)',
          ],
        }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="flex flex-col items-center gap-1.5">
        <span
          style={{
            fontFamily: "'Outfit', sans-serif",
            fontSize: '40px',
            fontWeight: 900,
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}
        >
          <span style={{ color: '#F0F1FA' }}>IMG</span>
          <span style={{ color: 'rgba(160,165,210,0.7)' }}>er</span>
        </span>

        <motion.p
          style={{ color: 'rgba(180,184,216,0.5)', fontSize: '13px', fontWeight: 500, letterSpacing: '0.01em' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.55 }}
        >
          Your images, engineered.
        </motion.p>
      </div>
    </motion.div>

    {/* CTA at bottom */}
    <motion.div
      className="absolute bottom-10 flex flex-col items-center gap-2 z-20"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 1.2 }}
    >
      <button
        onClick={handleBrowse}
        className="flex items-center gap-2 h-10 px-5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold transition-colors"
      >
        <Files size={14} strokeWidth={2} />
        Browse files
      </button>
      <p className="text-[11px] text-text-subtle">or pick a tool from the sidebar</p>
    </motion.div>
  </div>
  )
}
