import React, { useState } from 'react'
import {
  Minimize2, Crop, RefreshCw, Film, LayoutGrid, Tag, Sparkles, FilePenLine,
  ArrowDownToLine, ChevronsLeft, ChevronsRight, type LucideIcon,
  Settings, Info, WandSparkles,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useAppStore } from '../../store/useAppStore'
import type { AppMode } from '../../types'

interface NavItem {
  mode: AppMode
  icon: LucideIcon
  label: string
}

const IMAGE_ITEMS: NavItem[] = [
  { mode: 'remove-bg', icon: WandSparkles,    label: 'Remove BG' },
  { mode: 'compress', icon: Minimize2,       label: 'Compress' },
  { mode: 'resize',   icon: Crop,            label: 'Resize'   },
  { mode: 'convert',  icon: RefreshCw,       label: 'Convert'  },
  { mode: 'presets',  icon: LayoutGrid,      label: 'Presets'  },
  { mode: 'rename',   icon: FilePenLine,     label: 'Rename'   },
  { mode: 'metadata', icon: Tag,             label: 'Metadata' },
]

const VIDEO_ITEMS: NavItem[] = [
  { mode: 'download', icon: ArrowDownToLine, label: 'Download'      },
  { mode: 'extract',  icon: Film,            label: 'Extract Frame' },
]

export const Sidebar: React.FC = () => {
  const { mode, setMode, files, clearFiles } = useAppStore()
  const [expanded, setExpanded] = useState(true)
  const hasFiles    = files.length > 0
  const isVideoQueue = hasFiles && files.every((f) => f.isVideo)
  const isImageQueue = hasFiles && files.every((f) => !f.isVideo)

  const handleSwitchWithClear = (target: AppMode) => {
    clearFiles()
    setMode(target)
  }

  const renderItem = (item: NavItem, disabled: boolean) => {
    const active = mode === item.mode
    const Icon   = item.icon
    const conflictMsg = isVideoQueue
      ? 'Clear video queue to use this'
      : 'Clear image queue to use this'
    return (
      <div key={item.mode} className="relative group/item">
        <button
          onClick={() => {
            if (!disabled) {
              setMode(item.mode)
            } else if (window.confirm(`${conflictMsg}. Clear queue and switch to ${item.label}?`)) {
              handleSwitchWithClear(item.mode)
            }
          }}
          className={cn(
            'relative w-full flex items-center rounded-lg transition-all duration-100',
            expanded ? 'h-10 px-3 gap-3' : 'h-10 justify-center',
            disabled
              ? 'text-text-subtle/50 cursor-not-allowed'
              : active
                ? 'sidebar-nav-item--active text-text'
                : 'text-text-muted hover:bg-white/6 hover:text-text'
          )}
        >
          <span className="sidebar-nav-icon">
            <Icon size={18} strokeWidth={active ? 2.15 : 1.75} />
          </span>
          {expanded && <span className="text-[13px] font-medium whitespace-nowrap">{item.label}</span>}
        </button>

        {/* Tooltip when collapsed */}
        {!expanded && (
          <div className="absolute left-[calc(100%+6px)] top-1/2 -translate-y-1/2 z-[100] pointer-events-none opacity-0 group-hover/item:opacity-100 transition-opacity duration-100">
            <div className="glass border text-text text-[12px] px-2.5 py-1.5 rounded-md shadow-md whitespace-nowrap">
              {disabled ? `${item.label} - ${conflictMsg}` : item.label}
            </div>
          </div>
        )}
      </div>
    )
  }

  const SectionLabel: React.FC<{ label: string }> = ({ label }) =>
    expanded ? (
      <p className="text-[10px] font-semibold uppercase tracking-widest text-text-subtle/50 px-3 pt-1 pb-0.5 select-none">
        {label}
      </p>
    ) : (
      <div className="sidebar-divider mx-3 my-1" />
    )

  return (
    <aside
      className={cn(
        'glass relative flex flex-col border-r flex-shrink-0 transition-[width] duration-200 overflow-visible z-10',
        expanded ? 'w-48' : 'w-16'
      )}
    >
      <nav className="flex flex-col gap-0.5 p-2 pt-3 flex-1">
        {/* Home */}
        {renderItem({ mode: 'home', icon: Sparkles, label: 'Home' }, false)}

        {/* Images section */}
        <SectionLabel label="Images" />
        {IMAGE_ITEMS.map((item) => {
          // Rename works on any queue (images or videos) — never disable it.
          if (item.mode === 'rename') return renderItem(item, false)
          return renderItem(item, (isVideoQueue && item.mode !== 'extract') || (isImageQueue && item.mode === 'extract'))
        })}

        {/* Videos section */}
        <SectionLabel label="Video" />
        {VIDEO_ITEMS.map((item) =>
          renderItem(item, isImageQueue && item.mode === 'extract')
        )}
      </nav>

      <div className="sidebar-utility-nav">
        {renderItem({ mode: 'settings', icon: Settings, label: 'Settings' }, false)}
        {renderItem({ mode: 'about', icon: Info, label: 'About' }, false)}
      </div>

      {/* Collapse toggle */}
      <div className="sidebar-bottom p-2">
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
