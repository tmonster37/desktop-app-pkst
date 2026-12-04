import { app, BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { attachBackendIpc } from './api/ipc'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

function createWindow(): void {
  const rendererPath = join(__dirname, '../renderer/index.html')
  const devUrl = is.dev ? process.env.ELECTRON_RENDERER_URL : undefined
  const rendererUrl = devUrl ? new URL(devUrl).href : pathToFileURL(rendererPath).href
  if (devUrl) {
    const { protocol, hostname } = new URL(rendererUrl)
    if (
      !['http:', 'https:'].includes(protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    ) {
      throw new Error('The development renderer must use a loopback URL')
    }
  }
  const mainWindow = new BrowserWindow({
    title: 'MAIN Smart Parking',
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  const contents = mainWindow.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => event.preventDefault())
  contents.on('will-redirect', (event) => event.preventDefault())

  const assertTrustedSender = (event: IpcMainEvent | IpcMainInvokeEvent): void => {
    const frame = event.senderFrame
    if (!frame || frame !== contents.mainFrame || frame.url.split('#')[0] !== rendererUrl) {
      throw new Error('Untrusted sender')
    }
  }
  contents.ipc.handle('app:get-version', (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    return app.getVersion()
  })
  attachBackendIpc(contents, assertTrustedSender)

  mainWindow.once('ready-to-show', () => mainWindow.show())

  const load = devUrl ? mainWindow.loadURL(rendererUrl) : mainWindow.loadFile(rendererPath)
  void load.catch((error: unknown) => {
    console.error('Could not load the desktop renderer', error)
    if (!mainWindow.isDestroyed()) mainWindow.destroy()
  })
}

void app
  .whenReady()
  .then(() => {
    app.setName('MAIN Smart Parking')
    electronApp.setAppUserModelId('vn.parking.desktop')
    app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })
  .catch((error: unknown) => {
    console.error('Could not start MAIN Smart Parking', error)
    app.exit(1)
  })

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
