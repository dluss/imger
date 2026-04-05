import React, { useState } from 'react'
import { Minimize2, Crop, RefreshCw, Film, LayoutGrid, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAppStore } from '../../store/useAppStore'
import type { AppMode } from '../../types'

interface NavItem {
  mode: AppMode
  icon: React.FC<{ size?: number; strokeWidth?: number }>
  label: string
}

const NAV_ITEMS: NavItem[] = [
  { mode: 'compress', icon: Minimize2, label: 'Compress' },
  { mode: 'resize', icon: Crop, label: 'Resize' },
  { mode: 'convert', icon: RefreshCw, label: 'Convert' },
  { mode: 'extract', icon: Film, label: 'Extract' },
  { mode: 'presets', icon: LayoutGrid, label: 'Presets' },
]

export const Sidebar: React.FC = () => {
  const { mode, setMode, files } = useAppStore()
  const [expanded, setExpanded] = useState(false)
  const hasFiles = files.length > 0
  const isVideoQueue = hasFiles && files.every((f) => f.isVideo)
  const isImageQueue = hasFiles && files.every((f) => !f.isVideo)

  return (
    <aside
      className={cn(
        'glass relative flex flex-col border-r flex-shrink-0 transition-[width] duration-200 overflow-visible z-10',
        expanded ? 'w-48' : 'w-16'
      )}
    >
      <nav className="flex flex-col gap-1 p-2 flex-1 pt-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = mode === item.mode
          const disabled =
            (isVideoQueue && item.mode !== 'extract') ||
            (isImageQueue && item.mode === 'extract')

          return (
            <div key={item.mode} className="relative group/item">
              <button
                onClick={() => !disabled && setMode(item.mode)}
                disabled={disabled}
                className={cn(
                  'relative w-full flex items-center rounded-lg transition-all duration-100',
                  expanded ? 'h-10 px-3 gap-3' : 'h-10 justify-center',
                  disabled
                    ? 'text-text-subtle opacity-35 cursor-not-allowed'
                    : active
                      ? 'text-accent'
                      : 'text-text-muted hover:bg-white/6 hover:text-text'
                )}
                style={active ? {
                  background: 'rgba(75, 140, 245, 0.13)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  boxShadow: 'inset 2px 0 0 rgba(75, 140, 245, 0.9), inset 0 1px 0 rgba(75, 140, 245, 0.15)',
                } : undefined}
              >
                <Icon
                  size={18}
                  strokeWidth={active ? 2.25 : 1.75}
                />
                {expanded && (
                  <span className="text-[13px] font-medium whitespace-nowrap">{item.label}</span>
                )}
              </button>

              {!expanded && (
                <div className="absolute left-[calc(100%+6px)] top-1/2 -translate-y-1/2 z-[100] pointer-events-none opacity-0 group-hover/item:opacity-100 transition-opacity duration-100">
                  <div className="glass border text-text text-[12px] px-2.5 py-1.5 rounded-md shadow-md whitespace-nowrap">
                    {disabled
                      ? isVideoQueue ? 'Images only' : 'Videos only'
                      : item.label}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="p-2" style={{ borderTop: '1px solid rgba(255,255,255,0.09)' }}>
        <button
          onClick={() => setExpanded((v) => !v)}
          className={cn(
            'w-full h-9 flex items-center rounded-md text-text-muted hover:text-text hover:bg-white/6 transition-colors',
            expanded ? 'px-3 gap-2.5' : 'justify-center'
          )}
          title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {expanded ? <ChevronsLeft size={16} /> : <ChevronsRight size={16} />}
          {expanded && <span className="text-[13px]">Collapse</span>}
        </button>
      </div>
    </aside>
  )
}
