import type { FileItem, RenameSettings, RenameCleanup, OutputNamingSettings } from '../types'

export interface TokenContext {
  file: FileItem
  index: number                  // 1-based queue index
  counter: number                // numbering counter for this row
  counterPad: number
  width?: number
  height?: number
  exifDate?: string              // ISO string (preferred over mtime)
  mtime?: number                 // ms epoch fallback
}

const INVALID_FS_CHARS = /[<>:"/\\|?*\x00-\x1F]/g

function sanitize(s: string): string {
  return s.replace(INVALID_FS_CHARS, '_')
}

function parentFolder(p: string): string {
  const normalized = p.replace(/\\/g, '/')
  const parts = normalized.split('/').filter(Boolean)
  return parts.length >= 2 ? parts[parts.length - 2] : ''
}

function stripExt(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(0, dot) : name
}

function pad(n: number, width: number): string {
  return String(n).padStart(Math.max(width, 1), '0')
}

function formatDate(d: Date, fmt: string): string {
  const map: Record<string, string> = {
    YYYY: String(d.getFullYear()),
    YY: String(d.getFullYear()).slice(-2),
    MM: pad(d.getMonth() + 1, 2),
    DD: pad(d.getDate(), 2),
    HH: pad(d.getHours(), 2),
    mm: pad(d.getMinutes(), 2),
    ss: pad(d.getSeconds(), 2),
  }
  return fmt.replace(/YYYY|YY|MM|DD|HH|mm|ss/g, (k) => map[k] ?? k)
}

function resolveDate(ctx: TokenContext): Date | null {
  if (ctx.exifDate) {
    const d = new Date(ctx.exifDate)
    if (!isNaN(d.getTime())) return d
  }
  if (typeof ctx.mtime === 'number') return new Date(ctx.mtime)
  return null
}

export function resolveTokens(pattern: string, ctx: TokenContext): string {
  if (!pattern) return ''
  const file = ctx.file
  const nameNoExt = stripExt(file.name)
  return pattern.replace(/\{([^}]+)\}/g, (full, raw: string) => {
    const [head, fmt] = raw.split(':')
    switch (head) {
      case 'name':
        return nameNoExt
      case 'ext':
        return file.ext
      case 'n': {
        const padW = fmt ? parseInt(fmt, 10) || 0 : ctx.counterPad
        return pad(ctx.counter, padW)
      }
      case 'index':
        return String(ctx.index)
      case 'width':
        return ctx.width != null ? String(ctx.width) : ''
      case 'height':
        return ctx.height != null ? String(ctx.height) : ''
      case 'size':
        return String(file.size ?? 0)
      case 'parent':
        return parentFolder(file.path)
      case 'date': {
        const d = resolveDate(ctx)
        if (!d) return ''
        return formatDate(d, fmt || 'YYYY-MM-DD')
      }
      default:
        return full // unknown token kept literal so users see the typo
    }
  })
}

// Common camera/screenshot prefixes — matched at start, with optional digits after.
const CAMERA_PREFIX_RE = /^(IMG|IMAGE|DSC|DSCN|DSCF|PXL|PIC|PHOTO|VID|VIDEO|MOV|MVI|MAH|CLIP|Screenshot|Screen Shot|Snapshot)[\s_\-]*\d*[\s_\-]*/i
// "(1)" or "(12)" at end, optionally repeated, plus " - Copy" / " copy 2" patterns.
const DUPLICATE_TAIL_RE = /(\s*\((\d+)\)|\s*[-–]\s*Copy(\s*\d+)?|\s+copy(\s*\d+)?)+\s*$/i

export function applyCleanup(input: string, cleanup: RenameCleanup): string {
  let s = input
  if (cleanup.stripCameraPrefix) s = s.replace(CAMERA_PREFIX_RE, '')
  if (cleanup.separatorsToSpaces) {
    // Only between word characters — don't touch leading "." or trailing extensions handled elsewhere.
    s = s.replace(/(\w)[._](?=\w)/g, '$1 ')
  }
  if (cleanup.stripDuplicateMarks) s = s.replace(DUPLICATE_TAIL_RE, '')
  if (cleanup.collapseSpaces) s = s.replace(/\s+/g, ' ')
  if (cleanup.trimEdges) s = s.replace(/^[\s.]+|[\s.]+$/g, '')
  return s
}

function applyCase(s: string, mode: RenameSettings['caseTransform']): string {
  switch (mode) {
    case 'lower': return s.toLowerCase()
    case 'upper': return s.toUpperCase()
    case 'title': return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    default: return s
  }
}

export interface FindReplaceError {
  message: string
}

export function applyFindReplace(
  input: string,
  find: string,
  replace: string,
  useRegex: boolean
): { result: string; error?: FindReplaceError } {
  if (!find) return { result: input }
  try {
    const re = useRegex
      ? new RegExp(find, 'g')
      : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')
    return { result: input.replace(re, replace) }
  } catch (err) {
    return { result: input, error: { message: String(err) } }
  }
}

/** Auto-pad width: 100 files → 3, 10 → 2, 5 → 1. */
export function autoPad(total: number): number {
  if (total <= 0) return 1
  return Math.max(1, String(total).length)
}

/**
 * Standalone Rename tool: returns the full new basename WITHOUT extension.
 * Routes between Simple and Advanced modes.
 */
export function resolveRename(
  settings: RenameSettings,
  ctx: TokenContext,
  totalFiles?: number
): { name: string; regexError?: FindReplaceError } {
  if (settings.mode === 'simple') {
    return { name: resolveSimple(settings, ctx, totalFiles ?? 1) }
  }
  return resolveAdvanced(settings, ctx)
}

function resolveSimple(
  s: RenameSettings,
  ctx: TokenContext,
  totalFiles: number
): string {
  let body: string
  if (s.simpleBaseName.trim()) {
    // Sequential numbering: "Base 001, Base 002, ..."
    const counter = s.simpleStart + (ctx.index - 1)
    const padW = autoPad(totalFiles + (s.simpleStart - 1))
    body = `${s.simpleBaseName.trim()} ${pad(counter, padW)}`
  } else {
    body = stripExt(ctx.file.name)
    body = applyCleanup(body, s.cleanup)
  }
  body = applyCase(body, s.caseTransform)
  const result = `${s.prefix}${body}${s.suffix}`.trim()
  return sanitize(result) || stripExt(ctx.file.name)
}

function resolveAdvanced(
  s: RenameSettings,
  ctx: TokenContext
): { name: string; regexError?: FindReplaceError } {
  let body = resolveTokens(s.pattern || '{name}', ctx)
  const fr = applyFindReplace(body, s.find, s.replace, s.useRegex)
  body = fr.result
  body = applyCase(body, s.caseTransform)
  let result = `${s.prefix}${body}${s.suffix}`
  if (s.trim) result = result.trim()
  return { name: sanitize(result) || stripExt(ctx.file.name), regexError: fr.error }
}

/**
 * Shared output-naming layer for processing panels.
 * Returns a basename (no extension); the processor appends its own extension.
 */
export function resolveOutputName(
  settings: OutputNamingSettings,
  ctx: TokenContext
): string {
  const body = resolveTokens(settings.pattern || '{name}', ctx)
  let result = `${settings.prefix}${body}${settings.suffix}`
  result = result.trim()
  return sanitize(result) || stripExt(ctx.file.name)
}

/** True when the pattern references {date} (so the renderer can lazily fetch EXIF dates). */
export function patternUsesDate(...patterns: string[]): boolean {
  return patterns.some((p) => /\{date(\:[^}]*)?\}/.test(p))
}

/** Build the counter for a given queue row index (0-based). */
export function counterForRow(
  rowIndex: number,
  start: number,
  step: number
): number {
  return start + rowIndex * step
}

/**
 * Token-aware Backspace/Delete: when the caret sits at the boundary of a `{token}`,
 * or anywhere inside one, treat the token as a single character and remove the whole
 * thing. Returns null when standard browser behavior should apply (selection,
 * caret outside any token boundary, etc.).
 */
export function tokenAwareDelete(
  pattern: string,
  caretStart: number,
  caretEnd: number,
  key: 'Backspace' | 'Delete'
): { pattern: string; caret: number } | null {
  if (caretStart !== caretEnd) return null // let selection delete normally

  // Backspace: token immediately before caret ("{name}|")
  if (key === 'Backspace') {
    const before = pattern.slice(0, caretStart)
    const m = before.match(/\{[^{}]*\}$/)
    if (m) {
      const from = caretStart - m[0].length
      return { pattern: pattern.slice(0, from) + pattern.slice(caretStart), caret: from }
    }
  }

  // Delete: token immediately after caret ("|{name}")
  if (key === 'Delete') {
    const after = pattern.slice(caretStart)
    const m = after.match(/^\{[^{}]*\}/)
    if (m) {
      return {
        pattern: pattern.slice(0, caretStart) + pattern.slice(caretStart + m[0].length),
        caret: caretStart,
      }
    }
  }

  // Either key when caret is INSIDE a token ("{na|me}")
  const enclosing = findEnclosingToken(pattern, caretStart)
  if (enclosing) {
    return {
      pattern: pattern.slice(0, enclosing.from) + pattern.slice(enclosing.to),
      caret: enclosing.from,
    }
  }

  return null
}

/**
 * If `pos` lands inside a {...} token, return the nearer edge (token start or end).
 * Otherwise return `pos` unchanged. Use to snap caret/selection out of tokens
 * so they behave atomically in plain `<input>` fields.
 */
export function snapCaretToTokenEdge(pattern: string, pos: number): number {
  const found = findEnclosingToken(pattern, pos)
  if (!found) return pos
  const distToStart = pos - found.from
  const distToEnd = found.to - pos
  return distToStart <= distToEnd ? found.from : found.to
}

/**
 * Step the caret over an entire token in one keypress, skipping past `{...}`.
 * Returns the new caret position, or null when no token is adjacent.
 */
export function stepCaretOverToken(
  pattern: string,
  pos: number,
  direction: 'left' | 'right'
): number | null {
  if (direction === 'right') {
    const after = pattern.slice(pos)
    const m = after.match(/^\{[^{}]*\}/)
    if (m) return pos + m[0].length
    // inside a token?
    const found = findEnclosingToken(pattern, pos)
    if (found && pos < found.to) return found.to
  } else {
    const before = pattern.slice(0, pos)
    const m = before.match(/\{[^{}]*\}$/)
    if (m) return pos - m[0].length
    const found = findEnclosingToken(pattern, pos)
    if (found && pos > found.from) return found.from
  }
  return null
}

function findEnclosingToken(s: string, pos: number): { from: number; to: number } | null {
  let openAt = -1
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '{') openAt = i
    else if (ch === '}') {
      if (openAt >= 0 && pos > openAt && pos < i + 1) {
        return { from: openAt, to: i + 1 }
      }
      openAt = -1
    }
  }
  return null
}

/** Detect duplicate final names. Returns a Set of duplicates (lowercased). */
export function detectConflicts(names: string[]): Set<string> {
  const counts = new Map<string, number>()
  for (const n of names) {
    const k = n.toLowerCase()
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const dupes = new Set<string>()
  for (const [k, c] of counts) if (c > 1) dupes.add(k)
  return dupes
}
