import path from 'path'
import fs from 'fs/promises'
import { createUniquePath } from './image.processor'

export interface RenameJob {
  src: string
  /** Desired basename with extension, e.g. "vacation-001.jpg" */
  targetName: string
}

export interface RenameOptions {
  inPlace: boolean
  outDir: string  // ignored when inPlace=true
}

export interface RenameJobResult {
  src: string
  outPath: string
  error?: string
  skipped?: boolean
}

function splitName(name: string): { base: string; ext: string } {
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return { base: name, ext: '' }
  return { base: name.slice(0, dot), ext: name.slice(dot + 1) }
}

export async function renameFile(
  job: RenameJob,
  opts: RenameOptions
): Promise<RenameJobResult> {
  const { src, targetName } = job
  try {
    const dir = opts.inPlace ? path.dirname(src) : opts.outDir
    if (!opts.inPlace) {
      await fs.mkdir(dir, { recursive: true })
    }

    const { base, ext } = splitName(targetName)
    const srcBase = path.basename(src)
    const sameDir = path.resolve(dir) === path.resolve(path.dirname(src))
    if (sameDir && srcBase === targetName) {
      // no-op
      return { src, outPath: src, skipped: true }
    }

    // Resolve a unique target so we never overwrite existing files
    const candidate = path.join(dir, targetName)
    let outPath: string
    try {
      await fs.access(candidate)
      // exists — for in-place rename, if it's the source itself we tolerate (handled above),
      // otherwise create a unique variant
      outPath = await createUniquePath(dir, base, ext || 'bin')
    } catch {
      outPath = candidate
    }

    if (opts.inPlace) {
      try {
        await fs.rename(src, outPath)
      } catch (err: unknown) {
        const code = (err as NodeJS.ErrnoException)?.code
        if (code === 'EXDEV') {
          // cross-device rename — fall back to copy + delete
          await fs.copyFile(src, outPath)
          await fs.unlink(src)
        } else {
          throw err
        }
      }
    } else {
      await fs.copyFile(src, outPath)
    }

    return { src, outPath }
  } catch (err) {
    return { src, outPath: '', error: String(err) }
  }
}
