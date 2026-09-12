import React, { useState, useRef, useEffect, useMemo } from 'react'
import { ChevronRight, ArrowRight, AlertTriangle, X } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { cn } from '../../lib/utils'
import {
  tokenAwareDelete,
  snapCaretToTokenEdge,
  stepCaretOverToken,
  resolveOutputName,
  counterForRow,
  detectConflicts,
} from '../../lib/renaming'

const TOKEN_CHIPS: { token: string; title: string }[] = [
  { token: '{name}',            title: 'Original filename without extension' },
  { token: '{n}',               title: 'Sequence number using Start, Step and Pad below' },
  { token: '{n:03}',            title: 'Sequence number padded to 3 digits (001, 002, …)' },
  { token: '{date}',            title: 'File date (EXIF DateTaken if available, else modified time)' },
  { token: '{date:YYYY-MM-DD}', title: 'File date in custom format' },
  { token: '{width}',           title: 'Image width in pixels' },
  { token: '{height}',          title: 'Image height in pixels' },
  { token: '{parent}',          title: 'Name of the source folder' },
  { token: '{index}',           title: '1-based position in the queue' },
]

const SEPARATOR_CHIPS: { value: string; label: string; title: string }[] = [
  { value: '-', label: '-', title: 'Dash separator' },
  { value: '_', label: '_', title: 'Underscore separator' },
  { value: '.', label: '·', title: 'Dot separator' },
  { value: ' ', label: '␣', title: 'Space separator' },
]

export const OutputNamingSection: React.FC = () => {
  const { outputNaming, updateOutputNaming, files } = useAppStore()
  const [open, setOpen] = useState(false)

  const preview = useMemo(() => {
    if (!outputNaming.enabled) return []
    const imageFiles = files.filter((f) => !f.isVideo)
    return imageFiles.map((f, i) => {
      const newBase = resolveOutputName(outputNaming, {
        file: f,
        index: i + 1,
        counter: counterForRow(i, outputNaming.counterStart, outputNaming.counterStep),
        counterPad: outputNaming.counterPad,
        width: f.width,
        height: f.height,
      })
      const ext = f.ext || ''
      return {
        id: f.id,
        src: f.name,
        target: ext ? `${newBase}.${ext}` : newBase,
      }
    })
  }, [files, outputNaming])

  const dupes = useMemo(() => detectConflicts(preview.map((p) => p.target)), [preview])
  const collidingFiles = preview.reduce(
    (n, r) => n + (dupes.has(r.target.toLowerCase()) ? 1 : 0),
    0
  )
  const patternRef = useRef<HTMLInputElement>(null)
  const pendingCaret = useRef<number | null>(null)

  useEffect(() => {
    if (pendingCaret.current == null) return
    const el = patternRef.current
    const pos = pendingCaret.current
    pendingCaret.current = null
    if (!el) return
    el.focus()
    el.setSelectionRange(pos, pos)
  }, [outputNaming.pattern])

  const snappingRef = useRef(false)

  const handlePatternKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const el = e.currentTarget
      const result = tokenAwareDelete(
        outputNaming.pattern || '',
        el.selectionStart ?? 0,
        el.selectionEnd ?? 0,
        e.key
      )
      if (!result) return
      e.preventDefault()
      pendingCaret.current = result.caret
      updateOutputNaming({ pattern: result.pattern })
      return
    }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey) {
      const el = e.currentTarget
      const pos = (e.key === 'ArrowLeft' ? el.selectionStart : el.selectionEnd) ?? 0
      const stepped = stepCaretOverToken(
        outputNaming.pattern || '',
        pos,
        e.key === 'ArrowLeft' ? 'left' : 'right'
      )
      if (stepped != null) {
        e.preventDefault()
        snappingRef.current = true
        el.setSelectionRange(stepped, stepped)
      }
    }
  }

  const handlePatternSelect = (e: React.SyntheticEvent<HTMLInputElement>) => {
    if (snappingRef.current) {
      snappingRef.current = false
      return
    }
    const el = e.currentTarget
    const start = el.selectionStart ?? 0
    const end = el.selectionEnd ?? 0
    const newStart = snapCaretToTokenEdge(outputNaming.pattern || '', start)
    const newEnd = snapCaretToTokenEdge(outputNaming.pattern || '', end)
    if (newStart !== start || newEnd !== end) {
      snappingRef.current = true
      el.setSelectionRange(newStart, newEnd)
    }
  }

  const insertAtCaret = (snippet: string) => {
    const el = patternRef.current
    const current = outputNaming.pattern || ''
    if (!el || document.activeElement !== el) {
      updateOutputNaming({ pattern: current + snippet })
      pendingCaret.current = (current + snippet).length
      return
    }
    const start = el.selectionStart ?? current.length
    const end = el.selectionEnd ?? current.length
    const next = current.slice(0, start) + snippet + current.slice(end)
    pendingCaret.current = start + snippet.length
    updateOutputNaming({ pattern: next })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="h-px bg-border/10" />

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 -mx-1 px-1 py-0.5 rounded text-left hover:bg-white/4 transition-colors"
      >
        <ChevronRight
          size={13}
          className={cn('text-text-muted transition-transform', open && 'rotate-90')}
          strokeWidth={2}
        />
        <span className="text-[13px] text-text-muted flex-1">Custom output naming</span>
        {outputNaming.enabled && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-accent">On</span>
        )}
      </button>

      {open && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => updateOutputNaming({ enabled: !outputNaming.enabled })}
            className={cn(
              'flex flex-col items-start gap-1 px-3 py-2.5 rounded-lg border text-left transition-colors',
              outputNaming.enabled
                ? 'border-accent bg-accent-subtle'
                : 'border-white/10 bg-white/6 hover:border-white/22'
            )}
            title="Use a custom filename pattern instead of the default -compressed / -resized suffix."
          >
            <span
              className={cn(
                'text-[13px] font-semibold',
                outputNaming.enabled ? 'text-accent' : 'text-text'
              )}
            >
              Use custom naming
            </span>
            <span className={cn(
              'text-[12px] leading-snug',
              outputNaming.enabled ? 'text-text' : 'text-text-muted'
            )}>
              Overrides default <span className="font-mono">-compressed</span> /{' '}
              <span className="font-mono">-resized</span> suffix
            </span>
          </button>

          {outputNaming.enabled && (
            <>
              <label className="flex flex-col gap-1.5">
                <span
                  className="text-[12px] text-text-muted"
                  title="Build the output filename. Click chips to insert at your cursor."
                >
                  Pattern
                </span>
                <div className="relative">
                  <input
                    ref={patternRef}
                    type="text"
                    value={outputNaming.pattern}
                    onChange={(e) => updateOutputNaming({ pattern: e.target.value })}
                    onKeyDown={handlePatternKeyDown}
                    onSelect={handlePatternSelect}
                    placeholder="{name}"
                    title="Backspace/Delete removes a whole {token} at once."
                    className="glass-input h-9 pl-3 pr-8 rounded-md text-[13px] text-text border font-mono w-full"
                  />
                  {outputNaming.pattern && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        updateOutputNaming({ pattern: '' })
                        pendingCaret.current = 0
                      }}
                      title="Clear pattern"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded text-text-subtle hover:text-text hover:bg-white/10 transition-colors"
                    >
                      <X size={12} strokeWidth={2} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-text-subtle">
                  Click a chip to insert at your cursor. Hover for what it does.
                </p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {TOKEN_CHIPS.map(({ token, title }) => (
                    <button
                      key={token}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertAtCaret(token)}
                      title={title}
                      className="text-[11px] font-mono h-7 px-2 rounded-md border border-white/10 bg-white/8 hover:bg-white/14 hover:border-white/22 text-text-muted hover:text-text transition-colors"
                    >
                      {token}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="text-[10px] uppercase tracking-wider text-text-subtle mr-1">Separators</span>
                  {SEPARATOR_CHIPS.map(({ value, label, title }) => (
                    <button
                      key={value}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertAtCaret(value)}
                      title={title}
                      className="text-[13px] font-mono w-9 h-7 flex items-center justify-center rounded-md border border-white/10 bg-white/8 hover:bg-white/14 hover:border-white/22 text-text-muted hover:text-text transition-colors"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-text-muted">Prefix</span>
                  <input
                    type="text"
                    value={outputNaming.prefix}
                    onChange={(e) => updateOutputNaming({ prefix: e.target.value })}
                    className="glass-input h-9 px-3 rounded-md text-[13px] text-text border"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-text-muted">Suffix</span>
                  <input
                    type="text"
                    value={outputNaming.suffix}
                    onChange={(e) => updateOutputNaming({ suffix: e.target.value })}
                    className="glass-input h-9 px-3 rounded-md text-[13px] text-text border"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[12px] text-text-muted">Numbering for {`{n}`}</span>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-text-muted">Start</span>
                    <input
                      type="number"
                      value={outputNaming.counterStart}
                      onChange={(e) => updateOutputNaming({ counterStart: parseInt(e.target.value, 10) || 0 })}
                      title="The first number."
                      className="glass-input h-9 px-3 rounded-md text-[13px] text-text border tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-text-muted">Step</span>
                    <input
                      type="number"
                      value={outputNaming.counterStep}
                      onChange={(e) => updateOutputNaming({ counterStep: parseInt(e.target.value, 10) || 1 })}
                      title="How much to add for each next file."
                      className="glass-input h-9 px-3 rounded-md text-[13px] text-text border tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] text-text-muted">Pad</span>
                    <input
                      type="number"
                      value={outputNaming.counterPad}
                      onChange={(e) => updateOutputNaming({ counterPad: parseInt(e.target.value, 10) || 1 })}
                      title="Minimum digits. Shorter numbers get leading zeros."
                      className="glass-input h-9 px-3 rounded-md text-[13px] text-text border tabular-nums"
                    />
                  </label>
                </div>
                <p className="text-[11px] text-text-subtle font-mono">
                  Sequence: {(() => {
                    const start = outputNaming.counterStart
                    const step = Math.max(1, outputNaming.counterStep)
                    const pad = Math.max(1, outputNaming.counterPad)
                    return [0, 1, 2].map((i) => String(start + i * step).padStart(pad, '0')).join(', ') + ', …'
                  })()}
                </p>
              </div>

              {/* Live preview of resolved names */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-text-muted">Preview</span>
                  {collidingFiles > 0 && (
                    <span
                      className="text-[11px] text-danger flex items-center gap-1"
                      title="Multiple files would end up with the same name. They'll be auto-numbered when processed."
                    >
                      <AlertTriangle size={11} />
                      {collidingFiles} files share names
                    </span>
                  )}
                </div>
                {preview.length === 0 ? (
                  <p className="text-[11px] text-text-subtle py-1">
                    Add files to see preview.
                  </p>
                ) : (
                  <ul
                    className="overflow-y-auto scroll-stable flex flex-col gap-0.5"
                    style={{ maxHeight: 200 }}
                  >
                    {preview.map((row) => {
                      const isDupe = dupes.has(row.target.toLowerCase())
                      const unchanged = row.src === row.target
                      return (
                        <li
                          key={row.id}
                          className="flex items-center gap-2 px-1.5 py-1 rounded-md text-[11px] hover:bg-white/4 transition-colors"
                        >
                          <span className="font-mono text-text-subtle truncate flex-1" title={row.src}>
                            {row.src}
                          </span>
                          <ArrowRight size={10} className="text-text-subtle flex-shrink-0" />
                          <span
                            className={cn(
                              'font-mono truncate flex-1',
                              isDupe ? 'text-danger' : unchanged ? 'text-text-subtle' : 'text-text'
                            )}
                            title={row.target}
                          >
                            {row.target}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
