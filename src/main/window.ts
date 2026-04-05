import { BrowserWindow, shell, app, nativeImage } from 'electron'
import { join } from 'path'

export function createWindow(): BrowserWindow {
  // In packaged app, resources are at process.resourcesPath; in dev at project root
  const iconPath = app.isPackaged
    ? join(process.resourcesPath, 'ico-transparent.png')
    : join(__dirname, '../../resources/ico-transparent.png')
  const icon = nativeImage.createFromPath(iconPath)

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#000000',
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  win.on('ready-to-show', () => {
    win.show()
  })

  win.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    const levels = ['log', 'warn', 'error']
    const label = levels[level] ?? `level-${level}`
    console.log(`[renderer:${label}] ${message} (${sourceId}:${line})`)
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  // Prevent Electron from navigating away when files are dragged and dropped
  win.webContents.on('will-navigate', (event, url) => {
    const appUrl = isDev
      ? process.env['ELECTRON_RENDERER_URL'] ?? ''
      : `file://${join(__dirname, '../renderer/index.html')}`
    if (!url.startsWith(appUrl)) event.preventDefault()
  })

  const isDev = !app.isPackaged && process.env['NODE_ENV'] !== 'production'

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return win
}
