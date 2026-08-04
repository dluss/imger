import React, { useMemo, useEffect, useState, useRef } from 'react'
import { FilePenLine, ArrowRight, AlertTriangle, Sparkles, Wand2, ChevronRight, X } from 'lucide-react'
import { Select } from '../ui/Select'
import { Toggle } from '../ui/Toggle'
import { useAppStore } from '../../store/useAppStore'
import {
  resolveRename,
  counterForRow,
  detectConflicts,
  patternUsesDate,
  tokenAwareDelete,
  snapCaretToTokenEdge,
  stepCaretOverToken,
} from '../../lib/renaming'
import { cn } from '../../lib/utils'
import type { RenameCleanup } from '../../types'

const TOKEN_CHIPS: { token: string; title: string }[] = [
  { token: '{name}',            title: 'Original filename without extension' },
  { token: '{ext}',             title: 'Original file extension (without the dot)' },
  { token: '{n}',               title: 'Sequence number using Start, Step and Pad below' },
  { token: '{n:03}',            title: 'Sequence number padded to 3 digits (001, 002, …). Overrides Pad.' },
  { token: '{date}',            title: 'File date (EXIF DateTaken if available, else modified time)' },
  { token: '{date:YYYY-MM-DD}', title: 'File date in custom format. Tokens: YYYY YY MM DD HH mm ss' },
  { token: '{width}',           title: 'Image width in pixels (empty for videos)' },
  { token: '{height}',          title: 'Image height in pixels (empty for videos)' },
  { token: '{parent}',          title: 'Name of the source folder' },
  { token: '{index}',           title: '1-based position in the queue (always sequential)' },
]

const SEPARATOR_CHIPS: { value: string; label: string; title: string }[] = [
  { value: '-', label: '-',      title: 'Dash separator' },
  { value: '_', label: '_',      title: 'Underscore separator' },
  { value: '.', label: '·',      title: 'Dot separator' },
  { value: ' ', label: '␣',      title: 'Space separator' },
]

const CASE_OPTIONS = [
  { value: 'none', label: 'Keep as-is' },
  { value: 'lower', label: 'lowercase' },
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'title', label: 'Title Case' },
]

const CLEANUP_ITEMS: { key: keyof RenameCleanup; label: string; example: string }[] = [
  { key: 'stripCameraPrefix',   label: 'Remove camera prefixes',  example: 'IMG_1234_beach.jpg → beach.jpg' },
  { key: 'separatorsToSpaces',  label: 'Underscores & dots → spaces', example: 'beach_sunset.photo.jpg → beach sunset photo.jpg' },
  { key: 'collapseSpaces',      label: 'Collapse double spaces',  example: 'beach   sunset.jpg → beach sunset.jpg' },
  { key: 'stripDuplicateMarks', label: 'Strip "(1)" and " - Copy"', example: 'beach (2).jpg → beach.jpg' },
  { key: 'trimEdges',           label: 'Trim spaces & dots from edges', example: '  .beach.  → beach' },
]

const Section: React.FC<{
  title: string
  hint?: string
  defaultOpen?: boolean
  children: React.ReactNode
}> = ({ title, hint, defaultOpen = false, children }) => {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="flex flex-col">
      <div className="h-px bg-border" />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 -mx-1 px-1 h-9 rounded text-left hover:bg-white/4 transition-colors"
      >
        <ChevronRight
          size={13}
          className={cn('text-text-muted transition-transform', open && 'rotate-90')}
          strokeWidth={2}
        />
        <span className="text-[13px] text-text-muted flex-1">{title}</span>
        {hint && (
          <span className="text-[11px] text-text-subtle font-mono truncate max-w-[55%]">{hint}</span>
        )}
      </button>
      {open && <div className="flex flex-col gap-3 pb-3">{children}</div>}
    </div>
  )
}

export const RenamePanel: React.FC = () => {
  const { files, renameSettings, updateRenameSettings } = useAppStore()
  const s = renameSettings
  const [exifDates, setExifDates] = useState<Record<string, string>>({})
  const patternRef = useRef<HTMLInputElement>(null)
  const pendingCaret = useRef<number | null>(null)

  const isAdvanced = s.mode === 'advanced'

  // After pattern is updated programmatically (chip insert), restore focus + caret.
  useEffect(() => {
    if (pendingCaret.current == null) return
    const el = patternRef.current
    const pos = pendingCaret.current
    pendingCaret.current = null
    if (!el) return
    el.focus()
    el.setSelectionRange(pos, pos)
  }, [s.pattern])

  const snappingRef = useRef(false)

  const handlePatternKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      const el = e.currentTarget
      const result = tokenAwareDelete(
        s.pattern || '',
        el.selectionStart ?? 0,
        el.selectionEnd ?? 0,
        e.key
      )
      if (!result) return
      e.preventDefault()
      pendingCaret.current = result.caret
      updateRenameSettings({ pattern: result.pattern })
      return
    }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey) {
      const el = e.currentTarget
      const pos = (e.key === 'ArrowLeft' ? el.selectionStart : el.selectionEnd) ?? 0
      const stepped = stepCaretOverToken(
        s.pattern || '',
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
    const newStart = snapCaretToTokenEdge(s.pattern || '', start)
    const newEnd = snapCaretToTokenEdge(s.pattern || '', end)
    if (newStart !== start || newEnd !== end) {
      snappingRef.current = true
      el.setSelectionRange(newStart, newEnd)
    }
  }

  const insertAtCaret = (snippet: string) => {
    const el = patternRef.current
    const current = s.pattern || ''
    if (!el || document.activeElement !== el) {
      updateRenameSettings({ pattern: current + snippet })
      pendingCaret.current = (current + snippet).length
      return
    }
    const start = el.selectionStart ?? current.length
    const end = el.selectionEnd ?? current.length
    const next = current.slice(0, start) + snippet + current.slice(end)
    pendingCaret.current = start + snippet.length
    updateRenameSettings({ pattern: next })
  }

  // Advanced mode {date} EXIF lazy fetch
  useEffect(() => {
    if (!isAdvanced || !patternUsesDate(s.pattern)) return
    const missing = files.filter((f) => !f.isVideo && !(f.path in exifDates))
    if (missing.length === 0) return
    let cancelled = false
    ;(async () => {
      const updates: Record<string, string> = {}
      for (const f of missing) {
        try { updates[f.path] = await window.api.getExifDate(f.path) }
        catch { updates[f.path] = '' }
      }
      if (!cancelled) setExifDates((prev) => ({ ...prev, ...updates }))
    })()
    return () => { cancelled = true }
  }, [files, s.pattern, exifDates, isAdvanced])

  const { preview, dupes, regexError } = useMemo(() => {
    let regexError: string | undefined
    const total = files.length
    const rows = files.map((f, i) => {
      const counter = isAdvanced ? counterForRow(i, s.counterStart, s.counterStep) : 0
      const { name, regexError: re } = resolveRename(
        s,
        {
          file: f,
          index: i + 1,
          counter,
          counterPad: s.counterPad,
          exifDate: exifDates[f.path],
          width: f.width,
          height: f.height,
        },
        total
      )
      if (re && !regexError) regexError = re.message
      const finalName = f.ext ? `${name}.${f.ext}` : name
      return { src: f.name, target: finalName, id: f.id }
    })
    const dupes = detectConflicts(rows.map((r) => r.target))
    return { preview: rows, dupes, regexError }
  }, [files, s, exifDates, isAdvanced])

  const setCleanup = (patch: Partial<RenameCleanup>) =>
    updateRenameSettings({ cleanup: { ...s.cleanup, ...patch } })

  const cleanupAll = (value: boolean) =>
    updateRenameSettings({
      cleanup: {
        stripCameraPrefix: value,
        separatorsToSpaces: value,
        collapseSpaces: value,
        stripDuplicateMarks: value,
        trimEdges: value,
      },
    })

  const allCleanupOn = Object.values(s.cleanup).every(Boolean)

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div>
        <h3 className="text-[15px] font-semibold text-text flex items-center gap-2">
          <FilePenLine size={14} className="text-accent" strokeWidth={2} />
          Rename
        </h3>
        <p className="text-[13px] text-text-muted mt-1">
          Clean up file names or run a batch rename.
        </p>
      </div>

      <div className="h-px bg-border" />

      {/* Destination — segmented control with dynamic helper */}
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-text-muted">Destination</span>
        <div
          className="grid grid-cols-2 rounded-lg p-0.5 gap-0.5"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          {([
            { key: 'copy',    label: 'Save copies' },
            { key: 'inPlace', label: 'In place'    },
          ] as const).map(({ key, label }) => {
            const active = s.target === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => updateRenameSettings({ target: key })}
                title={key === 'copy'
                  ? 'Source files are untouched. New renamed copies are written to your output folder.'
                  : 'Source files are renamed on disk. Cannot be undone.'}
                className={cn(
                  'h-8 rounded-md text-[12px] font-medium transition-all whitespace-nowrap',
                  active ? 'text-text' : 'text-text-subtle hover:text-text-muted'
                )}
                style={active ? {
                  background: 'rgba(255,255,255,0.14)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
                } : undefined}
              >
                {label}
              </button>
            )
          })}
        </div>
        <p className="text-[11px] text-text-subtle leading-relaxed">
          {s.target === 'copy'
            ? 'Originals are kept. Renamed copies go to your output folder.'
            : 'Originals are renamed on disk. Cannot be undone.'}
        </p>
      </div>

      {/* Mode segmented control — matches MetadataPanel batch/per-file pattern */}
      <div
        className="grid grid-cols-2 rounded-lg p-0.5 gap-0.5"
        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        {([
          { key: 'simple',   label: 'Simple',   Icon: Sparkles },
          { key: 'advanced', label: 'Advanced', Icon: Wand2 },
        ] as const).map(({ key, label, Icon }) => {
          const active = s.mode === key
          return (
            <button
              key={key}
              onClick={() => updateRenameSettings({ mode: key })}
              title={key === 'simple'
                ? 'Quick clean-ups and sequential renaming.'
                : 'Tokens, find/replace, regex, custom numbering.'}
              className={cn(
                'flex items-center justify-center gap-1.5 h-8 rounded-md text-[12px] font-medium transition-all',
                active ? 'text-text' : 'text-text-subtle hover:text-text-muted'
              )}
              style={active ? {
                background: 'rgba(255,255,255,0.14)',
                boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
              } : undefined}
            >
              <Icon size={12} strokeWidth={active ? 2.2 : 1.75} />
              {label}
            </button>
          )
        })}
      </div>

      {/* Simple */}
      {!isAdvanced && (
        <>
          {/* Rename to */}
          <div className="flex flex-col gap-2">
            <span className="text-[13px] text-text-muted">Rename to</span>
            <input
              type="text"
              value={s.simpleBaseName}
              onChange={(e) => updateRenameSettings({ simpleBaseName: e.target.value })}
              placeholder="Leave empty to keep original names"
              className="glass-input h-9 px-3 rounded-md text-[13px] text-text border w-full"
            />
            {s.simpleBaseName.trim() ? (
              <>
                <label className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[12px] text-text-muted">Start numbering at</span>
                  <input
                    type="number"
                    min={0}
                    value={s.simpleStart}
                    onChange={(e) => updateRenameSettings({ simpleStart: parseInt(e.target.value, 10) || 1 })}
                    className="glass-input h-8 px-2 rounded-md text-[13px] text-text border text-right tabular-nums"
                    style={{ width: 80 }}
                  />
                </label>
                <p className="text-[11px] text-text-subtle">
                  Files become “{s.simpleBaseName.trim()} {String(s.simpleStart).padStart(3, '0')}”, “{s.simpleBaseName.trim()} {String(s.simpleStart + 1).padStart(3, '0')}”, …
                </p>
              </>
            ) : (
              <p className="text-[11px] text-text-subtle">
                Original names are kept. Use clean-up below to tidy them.
              </p>
            )}
          </div>

          {/* Clean up */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-text-muted">Clean up</span>
              <button
                type="button"
                onClick={() => cleanupAll(!allCleanupOn)}
                className="text-[11px] text-text-muted hover:text-text transition-colors"
              >
                {allCleanupOn ? 'Turn all off' : 'Turn all on'}
              </button>
            </div>
            <div className="flex flex-col gap-0.5">
              {CLEANUP_ITEMS.map(({ key, label, example }) => {
                const checked = s.cleanup[key]
                return (
                  <label
                    key={key}
                    className="flex items-start gap-3 px-1.5 py-1.5 cursor-pointer rounded-md hover:bg-white/4 transition-colors"
                    title={example}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setCleanup({ [key]: e.target.checked } as Partial<RenameCleanup>)}
                      className="mt-0.5 accent-accent flex-shrink-0"
                      style={{ width: 14, height: 14 }}
                    />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[13px] text-text leading-tight">{label}</span>
                      <span className="text-[11px] text-text-subtle font-mono truncate">{example}</span>
                    </div>
                  </label>
                )
              })}
            </div>
          </div>

          {/* Case */}
          <Select
            label="Case"
            value={s.caseTransform}
            onChange={(e) =>
              updateRenameSettings({ caseTransform: e.target.value as typeof s.caseTransform })
            }
            options={CASE_OPTIONS}
          />

          {/* Prefix / Suffix */}
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-text-muted">Prefix</span>
              <input
                type="text"
                value={s.prefix}
                onChange={(e) => updateRenameSettings({ prefix: e.target.value })}
                className="glass-input h-9 px-3 rounded-md text-[13px] text-text border"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] text-text-muted">Suffix</span>
              <input
                type="text"
                value={s.suffix}
                onChange={(e) => updateRenameSettings({ suffix: e.target.value })}
                className="glass-input h-9 px-3 rounded-md text-[13px] text-text border"
              />
            </label>
          </div>
        </>
      )}

      {/* Advanced */}
      {isAdvanced && (
        <div className="flex flex-col">
          <Section title="Pattern" hint={s.pattern || '{name}'} defaultOpen>
            <div className="relative">
              <input
                ref={patternRef}
                type="text"
                value={s.pattern}
                onChange={(e) => updateRenameSettings({ pattern: e.target.value })}
                onKeyDown={handlePatternKeyDown}
                onSelect={handlePatternSelect}
                placeholder="{name}"
                title="Click chips below to insert at the cursor. Example: {name}-{n:03}. Backspace/Delete removes a whole {token} at once."
                className="glass-input h-9 pl-3 pr-8 rounded-md text-[13px] text-text border font-mono w-full"
              />
              {s.pattern && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    updateRenameSettings({ pattern: '' })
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
              Click a chip to insert at your cursor. Hover any chip for what it does.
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
          </Section>

          <Section
            title="Replace text"
            hint={s.find ? `${s.find} → ${s.replace || '(removed)'}` : undefined}
          >
            <p className="text-[11px] text-text-subtle leading-relaxed">
              Find any text in each filename and replace it. Leave the right field empty to delete it.
            </p>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <input
                type="text"
                value={s.find}
                onChange={(e) => updateRenameSettings({ find: e.target.value })}
                placeholder={s.useRegex ? '\\d+' : 'IMG_'}
                title={s.useRegex
                  ? 'Regular expression. Example: \\d+ matches any digits.'
                  : 'The exact text to find. Every occurrence is replaced.'}
                className="glass-input h-9 px-3 rounded-md text-[13px] text-text border min-w-0"
              />
              <ArrowRight size={13} className="text-text-subtle flex-shrink-0" />
              <input
                type="text"
                value={s.replace}
                onChange={(e) => updateRenameSettings({ replace: e.target.value })}
                placeholder={s.useRegex ? '$1' : 'replace'}
                title={s.useRegex
                  ? 'Replacement. Use $1, $2 to refer to regex capture groups.'
                  : 'What to put in place of the found text. Leave empty to delete the match.'}
                className="glass-input h-9 px-3 rounded-md text-[13px] text-text border min-w-0"
              />
            </div>
            <Toggle
              checked={s.useRegex}
              onChange={(v) => updateRenameSettings({ useRegex: v })}
              label="Use pattern matching (regex)"
              description="For advanced users. Leave off for plain text."
              className="pt-1"
            />
            {regexError && (
              <p className="text-[11px] text-danger flex items-center gap-1.5">
                <AlertTriangle size={11} /> {regexError}
              </p>
            )}
          </Section>

          <Section
            title="Transform"
            hint={[
              s.caseTransform !== 'none' && CASE_OPTIONS.find((o) => o.value === s.caseTransform)?.label,
              s.prefix && `prefix “${s.prefix}”`,
              s.suffix && `suffix “${s.suffix}”`,
              s.trim && 'trimmed',
            ].filter(Boolean).join(' · ') || undefined}
          >
            <Select
              label="Case"
              value={s.caseTransform}
              onChange={(e) =>
                updateRenameSettings({ caseTransform: e.target.value as typeof s.caseTransform })
              }
              options={CASE_OPTIONS}
            />
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-text-muted">Prefix</span>
                <input
                  type="text"
                  value={s.prefix}
                  onChange={(e) => updateRenameSettings({ prefix: e.target.value })}
                  className="glass-input h-9 px-3 rounded-md text-[13px] text-text border"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-text-muted">Suffix</span>
                <input
                  type="text"
                  value={s.suffix}
                  onChange={(e) => updateRenameSettings({ suffix: e.target.value })}
                  className="glass-input h-9 px-3 rounded-md text-[13px] text-text border"
                />
              </label>
            </div>
            <Toggle
              checked={s.trim}
              onChange={(v) => updateRenameSettings({ trim: v })}
              label="Trim whitespace"
            />
          </Section>

          <Section
            title="Numbering"
            hint={(() => {
              const start = s.counterStart
              const step = Math.max(1, s.counterStep)
              const pad = Math.max(1, s.counterPad)
              return `${String(start).padStart(pad, '0')}, ${String(start + step).padStart(pad, '0')}, …`
            })()}
          >
            <p className="text-[11px] text-text-subtle leading-relaxed">
              Controls the <span className="font-mono">{`{n}`}</span> token. Has no effect if your pattern doesn't use it.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-text-muted">Start</span>
                <input
                  type="number"
                  value={s.counterStart}
                  onChange={(e) => updateRenameSettings({ counterStart: parseInt(e.target.value, 10) || 0 })}
                  title="The first number."
                  className="glass-input h-9 px-3 rounded-md text-[13px] text-text border tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-text-muted">Step</span>
                <input
                  type="number"
                  value={s.counterStep}
                  onChange={(e) => updateRenameSettings({ counterStep: parseInt(e.target.value, 10) || 1 })}
                  title="How much to add for each next file."
                  className="glass-input h-9 px-3 rounded-md text-[13px] text-text border tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] text-text-muted">Pad</span>
                <input
                  type="number"
                  value={s.counterPad}
                  onChange={(e) => updateRenameSettings({ counterPad: parseInt(e.target.value, 10) || 1 })}
                  title="Minimum digits. Shorter numbers get leading zeros."
                  className="glass-input h-9 px-3 rounded-md text-[13px] text-text border tabular-nums"
                />
              </label>
            </div>
            <p className="text-[11px] text-text-subtle font-mono">
              Sequence: {(() => {
                const start = s.counterStart
                const step = Math.max(1, s.counterStep)
                const pad = Math.max(1, s.counterPad)
                return [0, 1, 2].map((i) => String(start + i * step).padStart(pad, '0')).join(', ') + ', …'
              })()}
            </p>
          </Section>
        </div>
      )}

      {/* Preview */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] text-text-muted">Preview</span>
          {(() => {
            const collidingFiles = preview.reduce(
              (n, r) => n + (dupes.has(r.target.toLowerCase()) ? 1 : 0),
              0
            )
            if (collidingFiles === 0) return null
            return (
              <span
                className="text-[11px] text-danger flex items-center gap-1"
                title="Multiple files would end up with the same name. They'll be auto-numbered when processed, but check your pattern."
              >
                <AlertTriangle size={11} />
                {collidingFiles} files share names
              </span>
            )
          })()}
        </div>
        {preview.length === 0 ? (
          <p className="text-[12px] text-text-subtle py-2">
            Add files to see preview.
          </p>
        ) : (
          <ul
            className="overflow-y-auto scroll-stable flex flex-col gap-0.5"
            style={{ maxHeight: 320 }}
          >
            {preview.map((row) => {
              const isDupe = dupes.has(row.target.toLowerCase())
              const unchanged = row.src === row.target
              return (
                <li
                  key={row.id}
                  className="flex items-center gap-2 px-1.5 py-1.5 rounded-md text-[12px] hover:bg-white/4 transition-colors"
                >
                  <span className="font-mono text-text-subtle truncate flex-1" title={row.src}>
                    {row.src}
                  </span>
                  <ArrowRight size={11} className="text-text-subtle flex-shrink-0" />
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
    </div>
  )
}
