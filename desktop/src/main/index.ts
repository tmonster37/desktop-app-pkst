import { app, BrowserWindow, screen, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { attachBackendIpc } from './api/ipc'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import trayIcon from '../../resources/icons/tray-icon.png?asset'
import icon from '../../resources/icon.png?asset'
import { attachNativeIpc, normalizeRendererUrl } from './native/ipc'
import { ApplicationLogger } from './native/logger'
import { NotificationService } from './native/notifications'
import { NativePreferencesService } from './native/preferences'
import { TrayService } from './native/tray'
import { validateWindowBounds } from './native/windowBounds'

let mainWindow: BrowserWindow | null = null
let trayService: TrayService | null = null
let isQuitting = false

function focusOrRestoreWindow(win: BrowserWindow | null): void {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  if (!win.isVisible()) win.show()
  win.focus()
}

function createWindow(
  logger: ApplicationLogger,
  preferences: NativePreferencesService
): BrowserWindow {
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

  const currentPrefs = preferences.getPreferences()
  const workAreas = screen.getAllDisplays().map((d) => d.workArea)
  const restored =
    currentPrefs.rememberWindowSize || currentPrefs.rememberWindowPosition
      ? validateWindowBounds(currentPrefs.windowBounds, workAreas)
      : null

  const width = currentPrefs.rememberWindowSize && restored ? restored.width : 1440
  const height = currentPrefs.rememberWindowSize && restored ? restored.height : 900
  const posProps =
    currentPrefs.rememberWindowPosition && restored ? { x: restored.x, y: restored.y } : {}

  const window = new BrowserWindow({
    title: 'MAIN Smart Parking',
    width,
    height,
    ...posProps,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    icon,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged
    }
  })

  if (currentPrefs.rememberWindowSize && restored?.maximized) {
    window.maximize()
  }

  const contents = window.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (event) => event.preventDefault())
  contents.on('will-redirect', (event) => event.preventDefault())

  const expectedRendererUrl = normalizeRendererUrl(rendererUrl)
  const allowRendererPermission = (
    sender: typeof contents | null,
    permission: string,
    isMainFrame: boolean
  ): boolean =>
    sender === contents &&
    isMainFrame &&
    permission === 'clipboard-sanitized-write' &&
    normalizeRendererUrl(sender.getURL()) === expectedRendererUrl
  contents.session.setPermissionCheckHandler((sender, permission, _origin, details) =>
    allowRendererPermission(sender, permission, details.isMainFrame)
  )
  contents.session.setPermissionRequestHandler((sender, permission, callback, details) =>
    callback(allowRendererPermission(sender, permission, details.isMainFrame))
  )

  const assertTrustedSender = (event: IpcMainEvent | IpcMainInvokeEvent): void => {
    const frame = event.senderFrame
    if (
      !frame ||
      frame !== contents.mainFrame ||
      normalizeRendererUrl(frame.url) !== expectedRendererUrl
    ) {
      throw new Error('Untrusted sender')
    }
  }

  const sendNavigate = (route: string): void => {
    focusOrRestoreWindow(window)
    if (!window.isDestroyed() && !contents.isDestroyed()) {
      contents.send('native:navigate', route)
    }
  }

  const sendRefresh = (): void => {
    if (!window.isDestroyed() && !contents.isDestroyed()) {
      contents.send('native:refresh')
    }
  }

  const emitVisibility = (hidden: boolean): void => {
    if (!window.isDestroyed() && !contents.isDestroyed()) {
      contents.send('native:window-visibility', hidden)
    }
  }

  const notifications = new NotificationService(preferences, logger, sendNavigate, icon)

  if (!trayService) {
    trayService = new TrayService(
      trayIcon,
      {
        onOpenWindow: () => focusOrRestoreWindow(window),
        onNavigate: sendNavigate,
        onRefreshData: sendRefresh,
        onQuit: () => {
          isQuitting = true
          app.quit()
        }
      },
      logger
    )
    trayService.init()
  }

  contents.ipc.handle('app:get-version', (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    return app.getVersion()
  })
  attachBackendIpc(contents, assertTrustedSender)
  attachNativeIpc(window, contents, assertTrustedSender, {
    logger,
    preferences,
    notifications,
    tray: trayService,
    onQuit: () => {
      isQuitting = true
      app.quit()
    }
  })

  const captureBounds = (): void => {
    if (window.isDestroyed()) return
    const latestPrefs = preferences.getPreferences()
    if (!latestPrefs.rememberWindowSize && !latestPrefs.rememberWindowPosition) return
    const maximized = window.isMaximized()
    const raw = maximized ? window.getNormalBounds() : window.getBounds()
    const existing = latestPrefs.windowBounds
    preferences.scheduleWindowBoundsSave({
      x: latestPrefs.rememberWindowPosition ? raw.x : (existing?.x ?? raw.x),
      y: latestPrefs.rememberWindowPosition ? raw.y : (existing?.y ?? raw.y),
      width: latestPrefs.rememberWindowSize ? raw.width : (existing?.width ?? 1440),
      height: latestPrefs.rememberWindowSize ? raw.height : (existing?.height ?? 900),
      maximized
    })
  }

  window.on('resize', captureBounds)
  window.on('move', captureBounds)
  window.on('maximize', captureBounds)
  window.on('unmaximize', captureBounds)

  let announcedCloseToTray = false

  window.on('minimize', () => {
    const latestPrefs = preferences.getPreferences()
    if (latestPrefs.minimizeToTray) {
      window.hide()
    }
    emitVisibility(true)
  })

  window.on('hide', () => emitVisibility(true))
  window.on('show', () => emitVisibility(false))
  window.on('restore', () => emitVisibility(false))

  window.on('close', (event) => {
    if (isQuitting) return
    const latestPrefs = preferences.getPreferences()
    if (latestPrefs.closeToTray) {
      event.preventDefault()
      window.hide()
      emitVisibility(true)
      if (!announcedCloseToTray) {
        announcedCloseToTray = true
        void notifications.send({
          category: 'backend',
          title: 'MAIN Smart Parking vẫn đang chạy',
          body: 'Ứng dụng đã thu xuống khay hệ thống. Nhấn đúp biểu tượng khay hoặc chọn Thoát để đóng hẳn.',
          dedupeKey: 'desktop:close-to-tray',
          cooldownMs: 300_000
        })
      }
    }
  })

  window.once('ready-to-show', () => window.show())

  const load = devUrl ? window.loadURL(rendererUrl) : window.loadFile(rendererPath)
  void load.catch((error: unknown) => {
    logger.error('window', `Could not load the desktop renderer: ${String(error)}`)
    if (!window.isDestroyed()) window.destroy()
  })

  return window
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  const logger = new ApplicationLogger(join(app.getPath('userData'), 'logs', 'app.log'))
  const preferences = new NativePreferencesService(
    join(app.getPath('userData'), 'native-preferences.json'),
    logger
  )

  app.on('second-instance', () => {
    logger.info('app', 'Second instance attempted; restoring primary window')
    focusOrRestoreWindow(mainWindow)
  })

  void app
    .whenReady()
    .then(() => {
      app.setName('MAIN Smart Parking')
      electronApp.setAppUserModelId('vn.parking.desktop')
      app.on('browser-window-created', (_, window) => optimizer.watchWindowShortcuts(window))

      logger.info('app', `Started MAIN Smart Parking v${app.getVersion()}`)
      mainWindow = createWindow(logger, preferences)
      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          mainWindow = createWindow(logger, preferences)
        } else {
          focusOrRestoreWindow(mainWindow)
        }
      })
    })
    .catch((error: unknown) => {
      logger.error('app', `Could not start MAIN Smart Parking: ${String(error)}`)
      app.exit(1)
    })

  app.on('before-quit', () => {
    isQuitting = true
    preferences.flush()
    trayService?.destroy()
    trayService = null
    logger.info('app', 'Shutting down MAIN Smart Parking')
  })

  app.on('window-all-closed', () => {
    const latestPrefs = preferences.getPreferences()
    if (!latestPrefs.closeToTray && !latestPrefs.minimizeToTray && process.platform !== 'darwin') {
      app.quit()
    } else if (isQuitting && process.platform !== 'darwin') {
      app.quit()
    }
  })
}
