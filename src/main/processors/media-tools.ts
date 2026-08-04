import { createRequire } from 'module'
import { spawn } from 'child_process'
import fs from 'fs'

const require = createRequire(import.meta.url)
const ffmpegStatic = require('ffmpeg-static') as string | null

export function normalizeAsarPath(binaryPath: string, packaged: boolean): string {
  if (!packaged) return binaryPath
  return binaryPath.replace(/([\\/])app\.asar([\\/])/i, '$1app.asar.unpacked$2')
}

export function getFfmpegPath(packaged = process.env.NODE_ENV === 'production'): string {
  if (!ffmpegStatic) throw new Error('Bundled FFmpeg is unavailable for this platform.')
  const resolved = normalizeAsarPath(ffmpegStatic, packaged || ffmpegStatic.includes('app.asar'))
  if (!fs.existsSync(resolved)) {
    throw new Error(`Bundled FFmpeg was not found at ${resolved}`)
  }
  try {
    fs.accessSync(resolved, fs.constants.X_OK)
  } catch {
    throw new Error(`Bundled FFmpeg is not executable at ${resolved}`)
  }
  return resolved
}

export interface ProcessResult {
  stdout: string
  stderr: string
}

export function runExecutable(
  executable: string,
  args: string[],
  signal?: AbortSignal
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      windowsHide: true,
      shell: false,
      signal,
    })
    let stdout = ''
    let stderr = ''

    child.stdout.setEncoding('utf8')
    child.stderr.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => { stdout += chunk })
    child.stderr.on('data', (chunk: string) => { stderr += chunk })
    child.once('error', reject)
    child.once('close', (code) => {
      if (code === 0) resolve({ stdout, stderr })
      else reject(new Error(stderr.trim() || `${executable} exited with code ${code ?? 'unknown'}`))
    })
  })
}

export function runFfmpeg(args: string[], signal?: AbortSignal): Promise<ProcessResult> {
  return runExecutable(getFfmpegPath(), ['-nostdin', '-hide_banner', '-loglevel', 'error', ...args], signal)
}
