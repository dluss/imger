import React, { useEffect, useState } from 'react'
import { Minus, Square, X } from 'lucide-react'
import iconUrl from '../../assets/icon.png'

export const TitleBar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    window.api.isMaximized().then(setIsMaximized)
  }, [])

  const handleMaximize = async () => {
    await window.api.maximizeWindow()
    const max = await window.api.isMaximized()
    setIsMaximized(max)
  }

  return (
    <div
      className="glass flex items-center justify-between h-12 px-2 border-b flex-shrink-0"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <div className="flex items-center gap-3 px-3">
        <img
          src={iconUrl}
          alt="IMGer"
          className="w-7 h-7 rounded-lg flex-shrink-0 object-cover"
          draggable={false}
        />
        <span className="text-[14px] font-semibold text-text tracking-[-0.01em]">IMGer</span>
        <span className="text-[12px] text-text-muted">Image &amp; video processing</span>
      </div>

      <div
        className="flex items-center"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <button
          onClick={() => window.api.minimizeWindow()}
          aria-label="Minimize window"
          className="h-12 w-12 flex items-center justify-center text-text-muted hover:text-text hover:bg-white/8 transition-colors"
        >
          <Minus size={14} />
        </button>
        <button
          onClick={handleMaximize}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          className="h-12 w-12 flex items-center justify-center text-text-muted hover:text-text hover:bg-white/8 transition-colors"
        >
          <Square size={isMaximized ? 11 : 12} />
        </button>
        <button
          onClick={() => window.api.closeWindow()}
          aria-label="Close window"
          className="h-12 w-12 flex items-center justify-center text-text-muted hover:text-white hover:bg-danger transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
