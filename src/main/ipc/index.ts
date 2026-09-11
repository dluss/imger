import { ipcMain, BrowserWindow, dialog, app, shell } from 'electron'
import path from 'path'
import fs from 'fs/promises'
import { availableParallelism } from 'os'
import {
  compressImage,
  resizeImage,
  convertImage,
  getPreview,
  getImageMeta,
  getOutputExtension,
  inspectImage,
  readExif,
  writeMetadata,
  getExifDate,
  type CompressOptions,
  type ResizeOptions,
  type ConvertOptions,
  type OutputFormat,
  type WriteMetadataOptions,
} from '../processors/image.processor'
import { renameFile, type RenameJob, type RenameOptions } from '../processors/rename.processor'
import { extractFirstFrame, getVideoDuration, getVideoFramePreview, getVideoThumbnail } from '../processors/video.processor'
import {
  cancelDownload,
  detectPlatform,
  downloadVideo,
  fetchVideoInfo,
  getDownloaderStatus,
  updateDownloader,
} from '../processors/downloader'
import { createLimiter, mapWithConcurrency } from '../lib/concurrency'
import { removeImageBackground, type BackgroundRemovalOptions } from '../processors/background.processor'
import type { DownloadCookieSource, DownloadOptions, FileInspection, FrameOptions, JobResult } from '../../shared/api'

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tiff', '.bmp', '.heic', '.heif'])
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.flv', '.wmv', '.m4v', '.3gp', '.ts', '.mts', '.mpeg', '.mpg'])
const IMAGE_CONCURRENCY = Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)))
const runImageTask = createLimiter(IMAGE_CONCURRENCY)
const runFfmpegTask = createLimiter(2)
const runInspection = createLimiter(4)

function cleanBasename(value: string): string {
  return path.basename(value).replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/[. ]+$/g, '').trim() || 'output'
}

async function reserveBasenames(
  files: string[],
  outDir: string,
  extensionFor: (file: string, index: number) => string,
  requested: readonly (string | undefined)[] = []
): Promise<string[]> {
  const used = new Set<string>()
  const results: string[] = []
  for (let index = 0; index < files.length; index++) {
    const sourceBase = path.basename(files[index], path.extname(files[index]))
    const root = cleanBasename(requested[index] || sourceBase)
    const ext = extensionFor(files[index], index).replace(/^\./, '')
    let attempt = 1
    let candidateBase = root
    while (true) {
      const candidate = path.join(outDir, `${candidateBase}.${ext}`)
      const key = path.resolve(candidate).toLowerCase()
      let exists = used.has(key)
      if (!exists) {
        try {
          await fs.access(candidate)
          exists = true
        } catch {
          exists = false
        }
      }
      if (!exists) {
        used.add(key)
        results.push(candidateBase)
        break
      }
      attempt += 1
      candidateBase = `${root}-${attempt}`
    }
  }
  return results
}

export function registerIpcHandlers(win: BrowserWindow): void {
  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
  }))
  const sendProgress = (file: string, completed: number, total: number) => {
    win.webContents.send('progress', {
      index: completed,
      total,
      file,
      percent: Math.round((completed / total) * 100),
    })
  }

  const runFileBatch = <R>(files: string[], concurrency: number, worker: (file: string, index: number) => Promise<R>) =>
    mapWithConcurrency(files, concurrency, worker, (file, _index, completed) => sendProgress(file, completed, files.length))

  ipcMain.handle('window:minimize', () => win.minimize())
  ipcMain.handle('window:maximize', () => win.isMaximized() ? win.unmaximize() : win.maximize())
  ipcMain.handle('window:close', () => win.close())
  ipcMain.handle('window:isMaximized', () => win.isMaximized())

  ipcMain.handle('dialog:selectFolder', async () => {
    const result = await dialog.showOpenDialog(win, { properties: ['openDirectory'], title: 'Select Folder' })
    return result.canceled ? null : result.filePaths[0]
  })
  ipcMain.handle('dialog:selectFiles', async () => {
    const allExts = [...IMAGE_EXTS, ...VIDEO_EXTS].map((ext) => ext.slice(1))
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile', 'multiSelections'],
      title: 'Select Images & Videos',
      filters: [
        { name: 'Images & Videos', extensions: allExts },
        { name: 'Images', extensions: [...IMAGE_EXTS].map((ext) => ext.slice(1)) },
        { name: 'Videos', extensions: [...VIDEO_EXTS].map((ext) => ext.slice(1)) },
      ],
    })
    return result.canceled ? [] : result.filePaths
  })
  ipcMain.handle('dialog:selectOutputFolder', async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Select Output Folder',
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('file:scanFolder', async (_event, folderPath: string) => {
    const results: string[] = []
    const pending = [folderPath]
    while (pending.length > 0) {
      const batch = pending.splice(0, 8)
      await Promise.all(batch.map(async (directory) => {
        try {
          const entries = await fs.readdir(directory, { withFileTypes: true })
          for (const entry of entries) {
            const fullPath = path.join(directory, entry.name)
            if (entry.isDirectory()) pending.push(fullPath)
            else if (IMAGE_EXTS.has(path.extname(entry.name).toLowerCase()) || VIDEO_EXTS.has(path.extname(entry.name).toLowerCase())) results.push(fullPath)
          }
        } catch {
          // Unreadable folders are intentionally skipped.
        }
      }))
    }
    return results
  })
  ipcMain.handle('file:getDefaultOutput', () => path.join(app.getPath('pictures'), 'Imger Output'))
  ipcMain.handle('file:isVideo', (_event, filePath: string) => VIDEO_EXTS.has(path.extname(filePath).toLowerCase()))
  ipcMain.handle('file:getSize', async (_event, filePath: string) => fs.stat(filePath).then((stat) => stat.size).catch(() => 0))
  ipcMain.handle('file:inspect', async (_event, filePath: string): Promise<FileInspection> => runInspection(async () => {
    const isVideo = VIDEO_EXTS.has(path.extname(filePath).toLowerCase())
    try {
      if (isVideo) {
        const [stat, preview, duration] = await Promise.all([
          fs.stat(filePath),
          runFfmpegTask(() => getVideoThumbnail(filePath, app.getPath('temp'))),
          runFfmpegTask(() => getVideoDuration(filePath)),
        ])
        return { path: filePath, isVideo, size: stat.size, preview, duration: duration || undefined }
      }
      const inspection = await inspectImage(filePath)
      return { path: filePath, isVideo, ...inspection }
    } catch (error) {
      return { path: filePath, isVideo, size: 0, preview: '', error: error instanceof Error ? error.message : String(error) }
    }
  }))
  ipcMain.handle('shell:openFolder', (_event, folderPath: string) => shell.openPath(folderPath))
  ipcMain.handle('shell:openExternal', async (_event, rawUrl: string) => {
    const url = new URL(rawUrl)
    if (url.protocol !== 'https:') throw new Error('Only HTTPS links can be opened')
    await shell.openExternal(url.toString())
  })

  ipcMain.handle('image:compress', async (_event, files: string[], opts: CompressOptions, outDir: string, requested: string[] = []) => {
    const names = await reserveBasenames(files, outDir, (file) => getOutputExtension(file, opts.format), requested)
    return runFileBatch(files, IMAGE_CONCURRENCY, (file, index) => runImageTask(() => compressImage(file, outDir, { ...opts, outputBasename: names[index] })))
  })
  ipcMain.handle('image:resize', async (_event, files: string[], opts: ResizeOptions, outDir: string, requested: string[] = []) => {
    const names = await reserveBasenames(files, outDir, (file) => getOutputExtension(file, opts.format), requested)
    return runFileBatch(files, IMAGE_CONCURRENCY, (file, index) => runImageTask(() => resizeImage(file, outDir, { ...opts, outputBasename: names[index] })))
  })
  ipcMain.handle('image:convert', async (_event, files: string[], targetFormat: OutputFormat, outDir: string, perFileOpts: ConvertOptions[] = []) => {
    const names = await reserveBasenames(files, outDir, () => targetFormat === 'jpeg' ? 'jpg' : targetFormat, perFileOpts.map((opts) => opts.outputBasename))
    return runFileBatch(files, IMAGE_CONCURRENCY, (file, index) => runImageTask(() => convertImage(file, outDir, targetFormat, { outputBasename: names[index] })))
  })
  ipcMain.handle('image:removeBackground', async (_event, files: string[], opts: BackgroundRemovalOptions, outDir: string, requested: string[] = []) => {
    const requestedNames = files.map((file, index) => requested[index] || `${path.basename(file, path.extname(file))}-cutout`)
    const names = await reserveBasenames(files, outDir, () => 'png', requestedNames)
    // Run one at a time. Precision matting is memory-heavy and parallel sessions can exhaust RAM.
    return runFileBatch(files, 1, (file, index) => removeImageBackground(
      file,
      outDir,
      { ...opts, outputBasename: names[index] },
      (progress) => win.webContents.send('background:progress', {
        file,
        phase: progress.phase,
        percent: Math.round(((index + progress.percent / 100) / files.length) * 100),
      })
    ))
  })
  ipcMain.handle('image:preview', (_event, filePath: string) => getPreview(filePath))
  ipcMain.handle('image:meta', (_event, filePath: string) => getImageMeta(filePath))

  ipcMain.handle('video:extractFrame', async (_event, files: string[], opts: FrameOptions, outDir: string) => {
    const fmt = opts.format ?? 'png'
    const requested = files.map((file) => `${path.basename(file, path.extname(file))}_frame`)
    const names = await reserveBasenames(files, outDir, () => fmt, requested)
    return runFileBatch(files, 2, (file, index) => runFfmpegTask(() => extractFirstFrame(file, outDir, { ...opts, outputBasename: names[index] })))
  })
  ipcMain.handle('video:thumbnail', (_event, filePath: string) => runFfmpegTask(() => getVideoThumbnail(filePath, app.getPath('temp'))))
  ipcMain.handle('video:framePreview', (_event, filePath: string, timestamp: string) =>
    runFfmpegTask(() => getVideoFramePreview(filePath, app.getPath('temp'), timestamp)))

  ipcMain.handle('image:readExif', (_event, filePath: string) => readExif(filePath))
  ipcMain.handle('image:exifDate', (_event, filePath: string) => getExifDate(filePath))
  ipcMain.handle('image:writeMetadata', async (_event, files: string[], opts: WriteMetadataOptions, outDir: string, requested: string[] = []) => {
    if (opts.overwrite) {
      return runFileBatch(files, 1, (file, index) => runImageTask(() => writeMetadata(file, outDir, requested[index] ? { ...opts, outputBasename: requested[index] } : opts)))
    }
    const names = await reserveBasenames(files, outDir, (file) => getOutputExtension(file, opts.format), requested)
    return runFileBatch(files, IMAGE_CONCURRENCY, (file, index) => runImageTask(() => writeMetadata(file, outDir, { ...opts, outputBasename: names[index] })))
  })

  ipcMain.handle('rename:files', async (_event, jobs: RenameJob[], opts: RenameOptions) => {
    const results: JobResult[] = []
    for (let index = 0; index < jobs.length; index++) {
      const result = await renameFile(jobs[index], opts)
      results.push(result)
      sendProgress(jobs[index].src, index + 1, jobs.length)
    }
    return results
  })

  ipcMain.handle('download:detectPlatform', (_event, url: string) => detectPlatform(url))
  ipcMain.handle('download:fetchInfo', (_event, url: string, cookieSource: DownloadCookieSource = 'none') => fetchVideoInfo(url, cookieSource))
  ipcMain.handle('download:status', () => getDownloaderStatus())
  ipcMain.handle('download:update', () => updateDownloader())
  ipcMain.handle('download:cancel', (_event, id: string) => cancelDownload(id))
  ipcMain.handle('download:start', async (_event, id: string, url: string, opts: DownloadOptions, outDir: string) => {
    const result = await downloadVideo(id, url, outDir, opts, (progress) => win.webContents.send('download:progress', { id, ...progress }))
    win.webContents.send('download:done', { id, ...result })
    return result
  })
}
