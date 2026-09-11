import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { createWindow } from './window'
import { registerIpcHandlers } from './ipc'
import { disposeBackgroundWorker } from './processors/background.processor'

process.env.APP_ROOT = join(__dirname, '..')

let mainWindow: BrowserWindow | null = null

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })
}

app.whenReady().then(async () => {
  if (!hasSingleInstanceLock) return

  mainWindow = createWindow()
  registerIpcHandlers(mainWindow)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow()
      registerIpcHandlers(mainWindow!)
    }
  })
})

app.on('will-quit', () => {
  // The inference worker is unref'd, but release it explicitly so the model's
  // memory is freed promptly rather than at process teardown.
  void disposeBackgroundWorker()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
