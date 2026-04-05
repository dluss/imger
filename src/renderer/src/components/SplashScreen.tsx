import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import iconUrl from '../assets/icon.png'

interface SplashScreenProps {
  onDone: () => void
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [phase, setPhase] = useState<'in' | 'hold' | 'out'>('in')

  useEffect(() => {
    // Immediately hide the HTML cover — splash takes over from here
    const cover = document.getElementById('initial-cover')
    if (cover) cover.style.display = 'none'

    const holdTimer = setTimeout(() => setPhase('hold'), 700)
    const outTimer  = setTimeout(() => setPhase('out'),  2400)
    const doneTimer = setTimeout(() => onDone(),         3100)
    return () => {
      clearTimeout(holdTimer)
      clearTimeout(outTimer)
      clearTimeout(doneTimer)
    }
  }, [onDone])

  return (
    <AnimatePresence>
      {phase !== 'out' ? (
        <motion.div
          key="splash"
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-5"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: 'easeInOut' }}
        >
          {/* Frosted glass overlay over background image */}
          <motion.div
            className="absolute inset-0"
            style={{
              background: 'rgba(6, 8, 14, 0.68)',
              backdropFilter: 'blur(40px) saturate(2)',
              WebkitBackdropFilter: 'blur(40px) saturate(2)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          />

          {/* Glow halo */}
          <motion.div
            className="absolute rounded-full pointer-events-none"
            style={{
              width: 260,
              height: 260,
              background: 'radial-gradient(circle, rgba(91,109,245,0.28) 0%, transparent 70%)',
              filter: 'blur(32px)',
            }}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{
              opacity: phase === 'hold' ? 1 : 0.5,
              scale:   phase === 'hold' ? 1.2 : 0.8,
            }}
            transition={{ duration: 0.9, ease: [0.34, 1.2, 0.64, 1] }}
          />

          {/* Icon */}
          <motion.div
            className="relative z-10"
            initial={{ opacity: 0, scale: 0.5, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.34, 1.56, 0.64, 1], delay: 0.08 }}
          >
            <motion.img
              src={iconUrl}
              alt="IMGer"
              className="w-[88px] h-[88px] rounded-[22px]"
              style={{ boxShadow: '0 12px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08)' }}
              animate={{
                boxShadow: phase === 'hold'
                  ? '0 12px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.10), 0 0 40px rgba(91,109,245,0.35)'
                  : '0 12px 48px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08)',
              }}
              transition={{ duration: 0.6 }}
            />
          </motion.div>

          {/* App name */}
          <motion.div
            className="relative z-10 flex flex-col items-center gap-1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: 'easeOut', delay: 0.3 }}
          >
            <span
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: '36px',
                fontWeight: 900,
                letterSpacing: '-0.03em',
                lineHeight: 1,
              }}
            >
              <span style={{ color: '#F0F1FA' }}>IMG</span>
              <span style={{ color: 'rgba(160,165,210,0.75)' }}>er</span>
            </span>
            <motion.span
              style={{
                fontFamily: "'Outfit', sans-serif",
                fontSize: '13px',
                fontWeight: 500,
                letterSpacing: '0.08em',
                color: 'rgba(180,184,216,0.45)',
                textTransform: 'uppercase',
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.55 }}
            >
              Image &amp; video processing
            </motion.span>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
