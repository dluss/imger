import React, { useEffect, useRef } from 'react'
import { useAppStore } from '../store/useAppStore'
import { themeById } from '../lib/themes'

const FRAME_INTERVAL = 1000 / 30

export const HeroArtwork: React.FC = () => {
  const artworkRef = useRef<HTMLImageElement>(null)
  const theme = useAppStore((state) => state.theme)

  useEffect(() => {
    const artwork = artworkRef.current
    const host = artwork?.closest<HTMLElement>('.home-hero')
    if (!artwork || !host) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    let frame = 0
    let previousTime = 0
    let running = !document.hidden

    const render = () => {
      current.x += (target.x - current.x) * 0.065
      current.y += (target.y - current.y) * 0.065
      artwork.style.transform = `translate3d(${current.x * 14}px, ${current.y * 9}px, 0) scale(1.055) rotateX(${-current.y * 1.1}deg) rotateY(${current.x * 1.6}deg)`
    }

    const animate = (time: number) => {
      if (!running || reducedMotion) return
      if (time - previousTime >= FRAME_INTERVAL) {
        render()
        previousTime = time
      }
      frame = requestAnimationFrame(animate)
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      const x = (event.clientX - rect.left) / Math.max(1, rect.width)
      const y = (event.clientY - rect.top) / Math.max(1, rect.height)
      target.x = (x - 0.5) * 2
      target.y = (y - 0.5) * 2
      host.style.setProperty('--hero-pointer-x', `${Math.round(x * 100)}%`)
      host.style.setProperty('--hero-pointer-y', `${Math.round(y * 100)}%`)
    }

    const onPointerLeave = () => {
      target.x = 0
      target.y = 0
      host.style.removeProperty('--hero-pointer-x')
      host.style.removeProperty('--hero-pointer-y')
    }

    const onVisibilityChange = () => {
      running = !document.hidden
      cancelAnimationFrame(frame)
      if (running && !reducedMotion) {
        previousTime = performance.now()
        frame = requestAnimationFrame(animate)
      }
    }

    host.addEventListener('pointermove', onPointerMove)
    host.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (reducedMotion) render()
    else frame = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(frame)
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      host.style.removeProperty('--hero-pointer-x')
      host.style.removeProperty('--hero-pointer-y')
    }
  }, [])

  return (
    <div className="hero-artwork-frame" aria-hidden="true">
      <img
        ref={artworkRef}
        src={themeById(theme).hero}
        alt=""
        draggable={false}
        className="hero-artwork"
      />
    </div>
  )
}
