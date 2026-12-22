import { app, shell, type BrowserWindow, type IpcMainInvokeEvent, type WebContents } from 'electron'
import os from 'node:os'
import { z } from 'zod'
import type {
  CameraPreviewResult,
  CsvExportResult,
  NativePreferences,
  NativeSystemInfo,
  TraySessionState
} from '../../shared/nativeTypes'
import { join } from 'node:path'
import { fetchCameraPreview } from './cameraPreview'
import { exportCsvWithDialog } from './exportService'
import type { ApplicationLogger } from './logger'
import type { NotificationService } from './notifications'
import { nativePreferencesPatchSchema, type NativePreferencesService } from './preferences'
import type { TrayService } from './tray'

const notifyRequestSchema = z.strictObject({
  category: z.enum(['backend', 'device', 'capacity', 'rfid', 'test']),
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(300),
  route: z
    .string()
    .regex(/^\/[a-z0-9\-/]*$/i)
    .max(64)
    .optional(),
  dedupeKey: z.string().min(1).max(120).optional(),
  cooldownMs: z.number().int().min(0).max(3_600_000).optional()
})

const csvCellSchema = z.union([z.string(), z.number(), z.boolean(), z.null(), z.undefined()])

const csvExportRequestSchema = z.strictObject({
  defaultFilename: z.string().min(1).max(120),
  headers: z.array(z.string().max(120)).min(1).max(50),
  rows: z.array(z.array(csvCellSchema).max(50)).max(25_000)
})

const traySessionSchema = z.strictObject({
  authenticated: z.boolean(),
  role: z.enum(['ADMIN', 'USER']).nullable()
})

export function normalizeRendererUrl(url: string, win32 = process.platform === 'win32'): string {
  const base = url.split('#')[0]
  return win32
    ? base.replace(/^(file:\/\/\/)([a-zA-Z]):/, (_, prefix: string, drive: string) => `${prefix}${drive.toUpperCase()}:`)
    : base
}

export function isAllowedExternalUrl(url: string): boolean {
  if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return false
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

export function attachNativeIpc(
  window: BrowserWindow,
  contents: WebContents,
  assertTrustedSender: (event: IpcMainInvokeEvent) => void,
  services: {
    logger: ApplicationLogger
    preferences: NativePreferencesService
    notifications: NotificationService
    tray: TrayService
    onQuit: () => void
  }
): void {
  const { ipc } = contents
  let currentSession: TraySessionState = { authenticated: false, role: null }

  ipc.handle('native:get-preferences', (event, ...args: unknown[]): NativePreferences => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    return services.preferences.getPreferences()
  })

  ipc.handle(
    'native:set-preferences',
    (event, patch: unknown, ...rest: unknown[]): NativePreferences => {
      assertTrustedSender(event)
      if (rest.length !== 0) throw new Error('Unexpected arguments')
      const parsed = nativePreferencesPatchSchema.parse(patch)
      return services.preferences.updatePreferences(parsed)
    }
  )

  ipc.handle('native:get-system-info', (event, ...args: unknown[]): NativeSystemInfo => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    return {
      appName: app.getName(),
      appVersion: app.getVersion(),
      electronVersion: process.versions.electron ?? 'unknown',
      nodeVersion: process.versions.node ?? 'unknown',
      platform: os.platform(),
      osRelease: os.release(),
      isDev: !app.isPackaged
    }
  })

  ipc.handle('native:notify', async (event, payload: unknown, ...rest: unknown[]): Promise<boolean> => {
    assertTrustedSender(event)
    if (rest.length !== 0) throw new Error('Unexpected arguments')
    const parsed = notifyRequestSchema.parse(payload)
    return services.notifications.send(parsed)
  })

  ipc.handle(
    'native:export-csv',
    async (event, payload: unknown, ...rest: unknown[]): Promise<CsvExportResult> => {
      assertTrustedSender(event)
      if (rest.length !== 0) throw new Error('Unexpected arguments')
      const parsed = csvExportRequestSchema.parse(payload)
      return exportCsvWithDialog(window, parsed, services.logger)
    }
  )

  ipc.handle(
    'native:set-session-state',
    (event, payload: unknown, ...rest: unknown[]): void => {
      assertTrustedSender(event)
      if (rest.length !== 0) throw new Error('Unexpected arguments')
      const parsed = traySessionSchema.parse(payload)
      currentSession = parsed
      services.tray.updateSession(parsed)
    }
  )

  ipc.handle('native:quit', (event, ...args: unknown[]): void => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    services.onQuit()
  })

  ipc.handle('native:open-external-url', async (event, url: unknown, ...rest: unknown[]): Promise<boolean> => {
    assertTrustedSender(event)
    if (rest.length !== 0 || typeof url !== 'string' || !isAllowedExternalUrl(url)) {
      return false
    }
    try {
      await shell.openExternal(url)
      return true
    } catch {
      return false
    }
  })

  ipc.handle(
    'native:get-camera-preview',
    async (event, ...args: unknown[]): Promise<CameraPreviewResult> => {
      assertTrustedSender(event)
      if (args.length !== 0) throw new Error('Unexpected arguments')
      if (!currentSession.authenticated || currentSession.role !== 'ADMIN') {
        return {
          ok: false,
          reason: 'unauthorized',
          message: 'Chỉ quản trị viên mới được xem camera AI.'
        }
      }
      return fetchCameraPreview([process.cwd(), join(app.getAppPath(), '..')])
    }
  )
}
