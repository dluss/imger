import React, { useEffect, useState } from 'react'
import iconUrl from '../assets/icon.png'
import { useAppStore } from '../store/useAppStore'
import { themeById } from '../lib/themes'

interface SplashScreenProps {
  onDone: () => void
}

const MINIMUM_VISIBLE_MS = 1_700
const EXIT_FADE_MS = 280

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [leaving, setLeaving] = useState(false)
  const theme = useAppStore((state) => state.theme)

  useEffect(() => {
    document.getElementById('initial-cover')?.remove()
    const started = performance.now()
    let finishTimer = 0
    let exitTimer = 0
    let secondFrame = 0
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        const remaining = Math.max(0, MINIMUM_VISIBLE_MS - (performance.now() - started))
        finishTimer = window.setTimeout(() => {
          setLeaving(true)
          exitTimer = window.setTimeout(onDone, EXIT_FADE_MS)
        }, remaining)
      })
    })
    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
      window.clearTimeout(finishTimer)
      window.clearTimeout(exitTimer)
    }
  }, [onDone])

  return (
    <div
      className={leaving ? 'splash-screen splash-screen--leaving' : 'splash-screen'}
      role="status"
      aria-label="Starting IMGer"
    >
      <div className="splash-sculpture" style={{ backgroundImage: `url('${themeById(theme).hero}')` }} aria-hidden="true" />
      <div className="splash-vignette" aria-hidden="true" />

      <div className="splash-content">
        <div className="splash-brand-row">
          <span className="splash-mark-shell">
            <img src={iconUrl} alt="" width={54} height={54} className="splash-icon" />
          </span>
          <span className="splash-kicker">Private media studio</span>
        </div>

        <div className="splash-wordmark" aria-hidden="true">IMGER</div>
        <p className="splash-statement">Your images, engineered.</p>

        <div className="splash-progress" aria-hidden="true"><span /></div>
        <div className="splash-meta" aria-hidden="true">
          <span>Local processing</span>
          <span>Ready</span>
        </div>
      </div>
    </div>
  )
}
