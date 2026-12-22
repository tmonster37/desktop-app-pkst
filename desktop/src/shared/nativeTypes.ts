export interface WindowBounds {
  x: number
  y: number
  width: number
  height: number
  maximized: boolean
}

export interface NativePreferences {
  notificationsEnabled: boolean
  notifyBackend: boolean
  notifyDevices: boolean
  notifyCapacity: boolean
  notifyRfid: boolean
  minimizeToTray: boolean
  closeToTray: boolean
  backgroundMonitoring: boolean
  rememberWindowSize: boolean
  rememberWindowPosition: boolean
  windowBounds?: WindowBounds | null
}

export const DEFAULT_NATIVE_PREFERENCES: NativePreferences = {
  notificationsEnabled: true,
  notifyBackend: true,
  notifyDevices: true,
  notifyCapacity: true,
  notifyRfid: true,
  minimizeToTray: false,
  closeToTray: false,
  backgroundMonitoring: false,
  rememberWindowSize: true,
  rememberWindowPosition: true,
  windowBounds: null
}

export type NotificationCategory = 'backend' | 'device' | 'capacity' | 'rfid' | 'test'

export interface NativeNotificationRequest {
  category: NotificationCategory
  title: string
  body: string
  route?: string
  dedupeKey?: string
  cooldownMs?: number
}

export type CsvCell = string | number | boolean | null | undefined

export interface CsvExportRequest {
  defaultFilename: string
  headers: string[]
  rows: CsvCell[][]
}

export type CsvExportResult =
  | { status: 'saved'; filePath: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string }

export interface NativeSystemInfo {
  appName: string
  appVersion: string
  electronVersion: string
  nodeVersion: string
  platform: string
  osRelease: string
  isDev: boolean
}

export interface TraySessionState {
  authenticated: boolean
  role: 'ADMIN' | 'USER' | null
}

export type NativeBridge = {
  getPreferences(): Promise<NativePreferences>
  setPreferences(patch: Partial<NativePreferences>): Promise<NativePreferences>
  getSystemInfo(): Promise<NativeSystemInfo>
  notify(request: NativeNotificationRequest): Promise<boolean>
  exportCsv(request: CsvExportRequest): Promise<CsvExportResult>
  setSessionState(state: TraySessionState): Promise<void>
  quit(): Promise<void>
  openExternalUrl(url: string): Promise<boolean>
  onNavigate(handler: (route: string) => void): () => void
  onRefresh(handler: () => void): () => void
  onWindowVisibility(handler: (hidden: boolean) => void): () => void
}
