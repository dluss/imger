import crypto from 'crypto'
import path from 'path'
import fs from 'fs/promises'
import { createUniquePath } from './image.processor'
import { runFfmpeg } from './media-tools'
import type { FrameOptions, JobResult } from '../../shared/api'

interface InternalFrameOptions extends FrameOptions {
  outputBasename?: string
}

const TIMESTAMP_PATTERN = /^\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?$/

export function parseFfmpegDuration(output: string): number {
  const match = output.match(/Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/i)
  if (!match) return 0
  const hours = Number(match[1])
  const minutes = Number(match[2])
  const seconds = Number(match[3])
  const duration = hours * 3600 + minutes * 60 + seconds
  return Number.isFinite(duration) ? duration : 0
}

export async function getVideoDuration(src: string): Promise<number> {
  try {
    const result = await runFfmpeg(['-loglevel', 'info', '-i', src])
    return parseFfmpegDuration(result.stderr)
  } catch (error) {
    return parseFfmpegDuration(error instanceof Error ? error.message : String(error))
  }
}

export async function extractFirstFrame(
  src: string,
  outDir: string,
  opts: InternalFrameOptions = {}
): Promise<JobResult> {
  const name = opts.outputBasename ?? path.basename(src, path.extname(src))
  const fmt = opts.format ?? 'png'
  const timestamp = opts.timestamp ?? '00:00:00.001'
  let outPath = ''

  try {
    if (!TIMESTAMP_PATTERN.test(timestamp)) {
      throw new Error('Timestamp must use HH:MM:SS or HH:MM:SS.mmm format.')
    }
    await fs.mkdir(outDir, { recursive: true })
    outPath = await createUniquePath(outDir, opts.outputBasename ? name : `${name}_frame`, fmt)

    const encoderArgs = fmt === 'png'
      ? ['-compression_level', '0']
      : ['-q:v', String(opts.quality ?? 1)]

    await runFfmpeg([
      '-ss', timestamp,
      '-i', src,
      '-frames:v', '1',
      ...encoderArgs,
      '-n', outPath,
    ])
    return { src, outPath }
  } catch (error) {
    return { src, outPath: '', error: error instanceof Error ? error.message : String(error) }
  }
}

export async function getVideoThumbnail(src: string, tmpDir: string): Promise<string> {
  try {
    const stat = await fs.stat(src)
    const key = crypto
      .createHash('sha256')
      .update(`${path.resolve(src)}:${stat.mtimeMs}:${stat.size}`)
      .digest('hex')
      .slice(0, 24)
    const cacheDir = path.join(tmpDir, 'imger-thumbnails')
    const outPath = path.join(cacheDir, `${key}.jpg`)
    await fs.mkdir(cacheDir, { recursive: true })

    try {
      await fs.access(outPath)
    } catch {
      await runFfmpeg([
        '-ss', '00:00:00.001',
        '-i', src,
        '-frames:v', '1',
        '-vf', 'scale=300:-2',
        '-q:v', '5',
        '-y', outPath,
      ])
    }

    const buf = await fs.readFile(outPath)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return ''
  }
}

export async function getVideoFramePreview(
  src: string,
  tmpDir: string,
  timestamp: string
): Promise<string> {
  try {
    if (!TIMESTAMP_PATTERN.test(timestamp)) return ''
    const stat = await fs.stat(src)
    const key = crypto
      .createHash('sha256')
      .update(`${path.resolve(src)}:${stat.mtimeMs}:${stat.size}:${timestamp}`)
      .digest('hex')
      .slice(0, 28)
    const cacheDir = path.join(tmpDir, 'imger-frame-previews')
    const outPath = path.join(cacheDir, `${key}.jpg`)
    await fs.mkdir(cacheDir, { recursive: true })

    try {
      await fs.access(outPath)
    } catch {
      await runFfmpeg([
        '-ss', timestamp,
        '-i', src,
        '-frames:v', '1',
        '-vf', 'scale=960:-2',
        '-q:v', '3',
        '-y', outPath,
      ])
    }

    const buffer = await fs.readFile(outPath)
    return `data:image/jpeg;base64,${buffer.toString('base64')}`
  } catch {
    return ''
  }
}
