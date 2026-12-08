import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import {
  DEFAULT_NATIVE_PREFERENCES,
  type NativePreferences,
  type WindowBounds
} from '../../shared/nativeTypes'
import type { ApplicationLogger } from './logger'

const windowBoundsSchema = z.strictObject({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().min(400).max(10_000),
  height: z.number().finite().min(300).max(10_000),
  maximized: z.boolean()
})

export const nativePreferencesPatchSchema = z.strictObject({
  notificationsEnabled: z.boolean().optional(),
  notifyBackend: z.boolean().optional(),
  notifyDevices: z.boolean().optional(),
  notifyCapacity: z.boolean().optional(),
  notifyRfid: z.boolean().optional(),
  minimizeToTray: z.boolean().optional(),
  closeToTray: z.boolean().optional(),
  backgroundMonitoring: z.boolean().optional(),
  rememberWindowSize: z.boolean().optional(),
  rememberWindowPosition: z.boolean().optional(),
  windowBounds: windowBoundsSchema.nullable().optional()
})

const fullPreferencesSchema = z.object({
  notificationsEnabled: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.notificationsEnabled),
  notifyBackend: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.notifyBackend),
  notifyDevices: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.notifyDevices),
  notifyCapacity: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.notifyCapacity),
  notifyRfid: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.notifyRfid),
  minimizeToTray: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.minimizeToTray),
  closeToTray: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.closeToTray),
  backgroundMonitoring: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.backgroundMonitoring),
  rememberWindowSize: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.rememberWindowSize),
  rememberWindowPosition: z.boolean().default(DEFAULT_NATIVE_PREFERENCES.rememberWindowPosition),
  windowBounds: windowBoundsSchema.nullable().optional()
})

export class NativePreferencesService {
  private readonly filePath: string
  private readonly logger: ApplicationLogger
  private cache: NativePreferences
  private saveTimer: NodeJS.Timeout | null = null

  constructor(filePath: string, logger: ApplicationLogger) {
    this.filePath = filePath
    this.logger = logger
    this.cache = this.readFromDisk()
  }

  private readFromDisk(): NativePreferences {
    try {
      if (!existsSync(this.filePath)) return { ...DEFAULT_NATIVE_PREFERENCES }
      const raw = JSON.parse(readFileSync(this.filePath, 'utf8')) as unknown
      const parsed = fullPreferencesSchema.safeParse(raw)
      if (!parsed.success) return { ...DEFAULT_NATIVE_PREFERENCES }
      return {
        ...DEFAULT_NATIVE_PREFERENCES,
        ...parsed.data,
        windowBounds: parsed.data.windowBounds ?? null
      }
    } catch (error) {
      this.logger.warn('preferences', `Failed to read preferences: ${String(error)}`)
      return { ...DEFAULT_NATIVE_PREFERENCES }
    }
  }

  private writeNow(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true })
      writeFileSync(this.filePath, JSON.stringify(this.cache, null, 2), 'utf8')
    } catch (error) {
      this.logger.error('preferences', `Failed to write preferences: ${String(error)}`)
    }
  }

  getPreferences(): NativePreferences {
    return { ...this.cache }
  }

  updatePreferences(patch: Partial<NativePreferences>): NativePreferences {
    this.cache = {
      ...this.cache,
      ...patch
    }
    this.writeNow()
    return { ...this.cache }
  }

  scheduleWindowBoundsSave(bounds: WindowBounds): void {
    this.cache = { ...this.cache, windowBounds: bounds }
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.writeNow()
    }, 350)
  }

  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
      this.writeNow()
    }
  }
}
