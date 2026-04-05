import { createRequire } from 'module'
import path from 'path'
import fs from 'fs/promises'

const require = createRequire(import.meta.url)
const ffmpeg = require('fluent-ffmpeg') as typeof import('fluent-ffmpeg')
const ffmpegStatic = require('ffmpeg-static') as string | null

if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic)
}

export interface FrameOptions {
  format?: 'png' | 'jpg'
  timestamp?: string
  quality?: number
}

export interface VideoFrameResult {
  src: string
  outPath: string
  error?: string
}

export async function extractFirstFrame(
  src: string,
  outDir: string,
  opts: FrameOptions = {}
): Promise<VideoFrameResult> {
  const name = path.basename(src, path.extname(src))
  const fmt = opts.format ?? 'png'
  const ts = opts.timestamp ?? '00:00:00.001'
  const outPath = path.join(outDir, `${name}_frame.${fmt}`)

  await fs.mkdir(outDir, { recursive: true })

  return new Promise((resolve) => {
    const outputOptions: string[] = []

    if (fmt === 'png') {
      outputOptions.push('-vframes', '1')
      outputOptions.push('-compression_level', '0')
    } else {
      outputOptions.push('-vframes', '1')
      outputOptions.push('-q:v', String(opts.quality ?? 1))
    }

    ffmpeg(src)
      .seekInput(ts)
      .outputOptions(outputOptions)
      .output(outPath)
      .on('end', () => resolve({ src, outPath }))
      .on('error', (err: Error) => resolve({ src, outPath: '', error: err.message }))
      .run()
  })
}

export async function getVideoThumbnail(src: string, tmpDir: string): Promise<string> {
  const name = path.basename(src, path.extname(src))
  const outPath = path.join(tmpDir, `${name}_thumb.jpg`)

  await fs.mkdir(tmpDir, { recursive: true })

  return new Promise((resolve) => {
    ffmpeg(src)
      .seekInput('00:00:00.001')
      .outputOptions(['-vframes', '1', '-vf', 'scale=300:-1', '-q:v', '5'])
      .output(outPath)
      .on('end', () => {
        fs.readFile(outPath)
          .then((buf) => resolve(`data:image/jpeg;base64,${buf.toString('base64')}`))
          .catch(() => resolve(''))
      })
      .on('error', () => resolve(''))
      .run()
  })
}
