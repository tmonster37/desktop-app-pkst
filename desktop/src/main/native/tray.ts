import { Menu, Tray, nativeImage } from 'electron'
import type { TraySessionState } from '../../shared/nativeTypes'
import type { ApplicationLogger } from './logger'

export interface TrayCallbacks {
  onOpenWindow: () => void
  onNavigate: (route: string) => void
  onRefreshData: () => void
  onQuit: () => void
}

export class TrayService {
  private tray: Tray | null = null
  private sessionState: TraySessionState = { authenticated: false, role: null }
  private readonly iconPath: string
  private readonly callbacks: TrayCallbacks
  private readonly logger: ApplicationLogger

  constructor(iconPath: string, callbacks: TrayCallbacks, logger: ApplicationLogger) {
    this.iconPath = iconPath
    this.callbacks = callbacks
    this.logger = logger
  }

  init(): void {
    if (this.tray) return
    try {
      const image = nativeImage.createFromPath(this.iconPath)
      const resized = image.isEmpty() ? image : image.resize({ width: 16, height: 16 })
      this.tray = new Tray(resized)
      this.tray.setToolTip('MAIN Smart Parking')
      this.tray.on('double-click', () => this.callbacks.onOpenWindow())
      this.rebuildMenu()
    } catch (error) {
      this.logger.error('tray', `Failed to initialize tray: ${String(error)}`)
    }
  }

  updateSession(state: TraySessionState): void {
    this.sessionState = state
    this.rebuildMenu()
  }

  private rebuildMenu(): void {
    if (!this.tray) return
    const { authenticated, role } = this.sessionState
    const isAdmin = authenticated && role === 'ADMIN'

    const menu = Menu.buildFromTemplate([
      { label: 'Mở ứng dụng', click: () => this.callbacks.onOpenWindow() },
      { type: 'separator' },
      {
        label: 'Tổng quan',
        enabled: authenticated,
        click: () => {
          this.callbacks.onOpenWindow()
          this.callbacks.onNavigate('/dashboard')
        }
      },
      {
        label: 'Bãi đỗ xe',
        enabled: authenticated,
        click: () => {
          this.callbacks.onOpenWindow()
          this.callbacks.onNavigate('/parking')
        }
      },
      {
        label: 'Làm mới dữ liệu',
        enabled: authenticated,
        click: () => this.callbacks.onRefreshData()
      },
      {
        label: 'Thiết bị IoT',
        enabled: isAdmin,
        visible: isAdmin,
        click: () => {
          this.callbacks.onOpenWindow()
          this.callbacks.onNavigate('/devices')
        }
      },
      {
        label: 'Cài đặt',
        enabled: authenticated,
        click: () => {
          this.callbacks.onOpenWindow()
          this.callbacks.onNavigate('/settings')
        }
      },
      { type: 'separator' },
      { label: 'Thoát ứng dụng', click: () => this.callbacks.onQuit() }
    ])
    this.tray.setContextMenu(menu)
  }

  destroy(): void {
    if (this.tray) {
      this.tray.destroy()
      this.tray = null
    }
  }
}
