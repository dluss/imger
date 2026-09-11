import { createRequire } from 'module'
import { spawn } from 'child_process'
import fs from 'fs'
import path from 'path'

const require = createRequire(import.meta.url)

export function normalizeAsarPath(binaryPath: string, packaged: boolean): string {
  if (!packaged) return binaryPath
  return binaryPath.replace(/([\\/])app\.asar([\\/])/i, '$1app.asar.unpacked$2')
}

function isPackaged(): boolean {
  // NODE_ENV is not set in a packaged Electron main process, so asking Electron
  // directly is the only reliable signal. Read lazily and defensively so the
  // module stays importable (and testable) outside Electron.
  try {
    return require('electron').app?.isPackaged === true
  } catch {
    return false
  }
}

export function getFfmpegPath(packaged = isPackaged()): string {
  const executable = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
  const developmentPath = packaged ? null : require('ffmpeg-static') as string | null
  const resolved = packaged
    ? path.join(resourcesPath ?? path.dirname(process.execPath), 'ffmpeg', executable)
    : normalizeAsarPath(developmentPath ?? '', false)
  if (!resolved) throw new Error('Bundled FFmpeg is unavailable for this platform.')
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
