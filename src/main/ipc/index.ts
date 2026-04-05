import { ipcMain, BrowserWindow, dialog, app, shell } from 'electron'
import path from 'path'
import fs from 'fs/promises'
import {
  compressImage,
  resizeImage,
  convertImage,
  getPreview,
  getImageMeta,
  readExif,
  writeMetadata,
  type CompressOptions,
  type ResizeOptions,
  type OutputFormat,
  type WriteMetadataOptions,
} from '../processors/image.processor'
import { extractFirstFrame, getVideoThumbnail, type FrameOptions } from '../processors/video.processor'
import { downloadVideo, fetchVideoTitle, detectPlatform, type DownloadOptions } from '../processors/downloader'

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.tiff', '.bmp'])
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.flv', '.wmv', '.m4v', '.3gp', '.ts', '.mts', '.mpeg', '.mpg'])

export function registerIpcHandlers(win: BrowserWindow): void {
  // ── Window controls ────────────────────────────────────────
  ipcMain.handle('window:minimize', () => win.minimize())
  ipcMain.handle('window:maximize', () => {
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.handle('window:close', () => win.close())
  ipcMain.handle('window:isMaximized', () => win.isMaximized())

  // ── Dialogs ────────────────────────────────────────────────
  ipcMain.handle('dialog:selectFolder', async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Select Folder',
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle('dialog:selectFiles', async () => {
    const allExts = [...IMAGE_EXTS, ...VIDEO_EXTS].map((e) => e.slice(1))
    const result = await dialog.showOpenDialog(win, {
      properties: ['openFile', 'multiSelections'],
      title: 'Select Images & Videos',
      filters: [
        { name: 'Images & Videos', extensions: allExts },
        { name: 'Images', extensions: [...IMAGE_EXTS].map((e) => e.slice(1)) },
        { name: 'Videos', extensions: [...VIDEO_EXTS].map((e) => e.slice(1)) },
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

  // ── File system ────────────────────────────────────────────
  ipcMain.handle('file:scanFolder', async (_e, folderPath: string) => {
    const results: string[] = []
    async function scan(dir: string): Promise<void> {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true })
        await Promise.all(
          entries.map(async (entry) => {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) {
              await scan(full)
            } else {
              const ext = path.extname(entry.name).toLowerCase()
              if (IMAGE_EXTS.has(ext) || VIDEO_EXTS.has(ext)) {
                results.push(full)
              }
            }
          })
        )
      } catch {
        // skip unreadable directories
      }
    }
    await scan(folderPath)
    return results
  })

  ipcMain.handle('file:getDefaultOutput', () => {
    return path.join(app.getPath('pictures'), 'Imger Output')
  })

  ipcMain.handle('file:isVideo', (_e, filePath: string) => {
    return VIDEO_EXTS.has(path.extname(filePath).toLowerCase())
  })

  ipcMain.handle('shell:openFolder', (_e, folderPath: string) => {
    return shell.openPath(folderPath)
  })

  // ── Image operations ───────────────────────────────────────
  ipcMain.handle(
    'image:compress',
    async (_e, files: string[], opts: CompressOptions, outDir: string) => {
      console.log('[image:compress] outDir=%s files=%o opts=%o', outDir, files, opts)
      const results = []
      for (let i = 0; i < files.length; i++) {
        const r = await compressImage(files[i], outDir, opts)
        console.log('[image:compress] src=%s out=%s error=%s', files[i], r.outPath, r.error ?? '')
        results.push(r)
        win.webContents.send('progress', {
          index: i + 1,
          total: files.length,
          file: files[i],
          percent: Math.round(((i + 1) / files.length) * 100),
        })
      }
      return results
    }
  )

  ipcMain.handle(
    'image:resize',
    async (_e, files: string[], opts: ResizeOptions, outDir: string) => {
      console.log('[image:resize] outDir=%s files=%o opts=%o', outDir, files, opts)
      const results = []
      for (let i = 0; i < files.length; i++) {
        const r = await resizeImage(files[i], outDir, opts)
        console.log('[image:resize] src=%s out=%s error=%s', files[i], r.outPath, r.error ?? '')
        results.push(r)
        win.webContents.send('progress', {
          index: i + 1,
          total: files.length,
          file: files[i],
          percent: Math.round(((i + 1) / files.length) * 100),
        })
      }
      return results
    }
  )

  ipcMain.handle(
    'image:convert',
    async (_e, files: string[], targetFormat: OutputFormat, outDir: string) => {
      console.log('[image:convert] outDir=%s files=%o targetFormat=%s', outDir, files, targetFormat)
      const results = []
      for (let i = 0; i < files.length; i++) {
        const r = await convertImage(files[i], outDir, targetFormat)
        console.log('[image:convert] src=%s out=%s error=%s', files[i], r.outPath, r.error ?? '')
        results.push(r)
        win.webContents.send('progress', {
          index: i + 1,
          total: files.length,
          file: files[i],
          percent: Math.round(((i + 1) / files.length) * 100),
        })
      }
      return results
    }
  )

  ipcMain.handle('image:preview', (_e, filePath: string) => getPreview(filePath))
  ipcMain.handle('image:meta', (_e, filePath: string) => getImageMeta(filePath))

  // ── Video operations ───────────────────────────────────────
  ipcMain.handle(
    'video:extractFrame',
    async (_e, files: string[], opts: FrameOptions, outDir: string) => {
      console.log('[video:extractFrame] outDir=%s files=%o opts=%o', outDir, files, opts)
      const results = []
      for (let i = 0; i < files.length; i++) {
        const r = await extractFirstFrame(files[i], outDir, opts)
        console.log('[video:extractFrame] src=%s out=%s error=%s', files[i], r.outPath, r.error ?? '')
        results.push(r)
        win.webContents.send('progress', {
          index: i + 1,
          total: files.length,
          file: files[i],
          percent: Math.round(((i + 1) / files.length) * 100),
        })
      }
      return results
    }
  )

  ipcMain.handle('video:thumbnail', (_e, filePath: string) =>
    getVideoThumbnail(filePath, app.getPath('temp'))
  )

  ipcMain.handle('file:getSize', async (_e, filePath: string) => {
    try {
      const stat = await fs.stat(filePath)
      return stat.size
    } catch {
      return 0
    }
  })

  // ── Metadata operations ────────────────────────────────────
  ipcMain.handle('image:readExif', (_e, filePath: string) => readExif(filePath))

  // ── Download operations ────────────────────────────────────
  ipcMain.handle('download:detectPlatform', (_e, url: string) => detectPlatform(url))

  ipcMain.handle('download:fetchTitle', (_e, url: string) => fetchVideoTitle(url))

  ipcMain.handle(
    'download:start',
    async (_e, id: string, url: string, opts: DownloadOptions, outDir: string) => {
      const result = await downloadVideo(url, outDir, opts, (progress) => {
        win.webContents.send('download:progress', { id, ...progress })
      })
      win.webContents.send('download:done', { id, ...result })
      return result
    }
  )

  ipcMain.handle(
    'image:writeMetadata',
    async (_e, files: string[], opts: WriteMetadataOptions, outDir: string) => {
      const results = []
      for (let i = 0; i < files.length; i++) {
        const r = await writeMetadata(files[i], outDir, opts)
        results.push(r)
        win.webContents.send('progress', {
          index: i + 1,
          total: files.length,
          file: files[i],
          percent: Math.round(((i + 1) / files.length) * 100),
        })
      }
      return results
    }
  )
}
