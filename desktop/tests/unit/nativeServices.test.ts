import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_NATIVE_PREFERENCES } from '../../src/shared/nativeTypes'
import { ApplicationLogger, formatLogLine, redactLogText } from '../../src/main/native/logger'
import {
  buildCsvContent,
  escapeCsvCell,
  sanitizeCsvFilename
} from '../../src/main/native/exportService'
import { NotificationDeduper, isCategoryEnabled } from '../../src/main/native/notifications'
import { normalizeRendererUrl } from '../../src/main/native/ipc'
import { validateWindowBounds } from '../../src/main/native/windowBounds'
import { computeAdaptiveInterval } from '../../src/renderer/src/api/pollingPolicy'
import { ApiRequestError } from '../../src/renderer/src/api/services'

describe('Day 14 Native Services', () => {
  it('redacts sensitive secrets in application logs and rotates files when oversized', () => {
    const redacted = redactLogText(
      'login failed password=mysecretpass token="abc123" Cookie: JSESSIONID=xyz987'
    )
    expect(redacted).not.toContain('mysecretpass')
    expect(redacted).not.toContain('abc123')
    expect(redacted).not.toContain('xyz987')
    expect(redacted).toContain('[REDACTED]')

    const line = formatLogLine('INFO', 'auth', 'user login password=secret\nnextline')
    expect(line).toContain('[INFO] [auth]')
    expect(line).not.toContain('secret')

    const dir = mkdtempSync(join(tmpdir(), 'parking-log-'))
    try {
      const logPath = join(dir, 'app.log')
      const logger = new ApplicationLogger(logPath, 60)
      logger.info('boot', 'first entry with enough bytes to exceed limit 1234567890')
      logger.info('boot', 'second entry triggering rotation 1234567890')
      expect(existsSync(logPath)).toBe(true)
      expect(existsSync(`${logPath}.1`)).toBe(true)
      expect(readFileSync(logPath, 'utf8')).toContain('second entry')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('validates window bounds and recovers off-screen multi-monitor positions', () => {
    const primary = { x: 0, y: 0, width: 1920, height: 1080 }
    const normal = validateWindowBounds(
      { x: 100, y: 80, width: 1200, height: 800, maximized: false },
      [primary]
    )
    expect(normal).toEqual({ x: 100, y: 80, width: 1200, height: 800, maximized: false })

    const clampedMin = validateWindowBounds(
      { x: 50, y: 50, width: 500, height: 400, maximized: false },
      [primary]
    )
    expect(clampedMin).toEqual({ x: 50, y: 50, width: 1024, height: 700, maximized: false })

    // Secondary monitor at x=1920 disconnected -> only primary workArea remains
    const recovered = validateWindowBounds(
      { x: 2200, y: 120, width: 1280, height: 800, maximized: false },
      [primary]
    )
    expect(recovered).not.toBeNull()
    expect(recovered!.x).toBeGreaterThanOrEqual(0)
    expect(recovered!.x + recovered!.width).toBeLessThanOrEqual(primary.width)
  })

  it('escapes Vietnamese CSV cells, protects against formula injection, and sanitizes filenames', () => {
    expect(escapeCsvCell('=CMD()')).toBe('"\'=CMD()"')
    expect(escapeCsvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"')
    expect(escapeCsvCell('-1+1')).toBe('"\'-1+1"')
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"')

    const content = buildCsvContent(
      ['Mã', 'Tên chủ thẻ'],
      [['D12F2EF0', 'Nguyễn Văn A, "VIP"']]
    )
    expect(content.startsWith('\uFEFF')).toBe(true)
    expect(content).toContain('Mã,Tên chủ thẻ\r\nD12F2EF0,"Nguyễn Văn A, ""VIP"""')

    expect(sanitizeCsvFilename('../../bao cao:01?.csv')).toBe('bao cao-01-.csv')
    expect(sanitizeCsvFilename('danh-sach')).toBe('danh-sach.csv')
  })

  it('enforces background monitoring policy and auth stops', () => {
    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: null,
        failureCount: 0,
        windowHidden: true,
        backgroundMonitoring: false
      })
    ).toBe(false)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: null,
        failureCount: 0,
        windowHidden: true,
        backgroundMonitoring: true
      })
    ).toBe(15_000)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: new ApiRequestError({ kind: 'unauthorized', httpStatus: 401 }),
        failureCount: 1,
        windowHidden: true,
        backgroundMonitoring: true
      })
    ).toBe(false)
  })

  it('deduplicates notifications within cooldown and respects category toggles', () => {
    const deduper = new NotificationDeduper()
    expect(deduper.shouldSend('backend:down', 60_000, 100_000)).toBe(true)
    expect(deduper.shouldSend('backend:down', 60_000, 120_000)).toBe(false)
    expect(deduper.shouldSend('backend:down', 60_000, 165_000)).toBe(true)
    expect(deduper.shouldSend('test', 0, 165_000)).toBe(true)
    expect(deduper.shouldSend('test', 0, 165_001)).toBe(true)

    expect(isCategoryEnabled(DEFAULT_NATIVE_PREFERENCES, 'backend')).toBe(true)
    expect(
      isCategoryEnabled({ ...DEFAULT_NATIVE_PREFERENCES, notificationsEnabled: false }, 'backend')
    ).toBe(false)
    expect(
      isCategoryEnabled({ ...DEFAULT_NATIVE_PREFERENCES, notifyDevices: false }, 'device')
    ).toBe(false)
    expect(
      isCategoryEnabled({ ...DEFAULT_NATIVE_PREFERENCES, notifyDevices: false }, 'capacity')
    ).toBe(true)
  })

  it('normalizes Windows drive-letter casing in renderer file URLs for trusted-sender IPC', () => {
    expect(
      normalizeRendererUrl('file:///d:/desktop%20app/out/renderer/index.html#/login', true)
    ).toBe('file:///D:/desktop%20app/out/renderer/index.html')
    expect(
      normalizeRendererUrl('file:///D:/desktop%20app/out/renderer/index.html#/parking', true)
    ).toBe('file:///D:/desktop%20app/out/renderer/index.html')
    expect(normalizeRendererUrl('http://localhost:5173/#/login', true)).toBe(
      'http://localhost:5173/'
    )
  })
})
