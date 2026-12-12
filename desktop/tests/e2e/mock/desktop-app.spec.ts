import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  _electron as electron,
  expect,
  test,
  type ElectronApplication,
  type Page
} from '@playwright/test'
import { startMockBackend, type MockServerController } from './mockServer'

const DESKTOP_ROOT = join(__dirname, '..', '..', '..')
const MAIN_ENTRY = join(DESKTOP_ROOT, 'out', 'main', 'index.js')

let mockServer: MockServerController
let electronApp: ElectronApplication
let page: Page

async function loginAs(username: string, password: string): Promise<void> {
  await page.getByLabel(/Tên đăng nhập/i).fill(username)
  await page.getByLabel(/^Mật khẩu/i).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.locator('h1')).toHaveText('Tổng quan')
}

test.describe('MAIN Smart Parking Desktop — Mock E2E Suite', () => {
  test.beforeEach(async () => {
    mockServer = await startMockBackend()
    const env = { ...process.env, PARKING_API_BASE_URL: mockServer.baseUrl }
    delete env.ELECTRON_RUN_AS_NODE

    const profile = test.info().outputPath('electron-profile')
    await mkdir(profile, { recursive: true })
    await writeFile(
      join(profile, 'native-preferences.json'),
      JSON.stringify({ notifyBackend: false, notifyDevices: false, notifyCapacity: false, notifyRfid: false })
    )
    electronApp = await electron.launch({
      args: [MAIN_ENTRY, `--user-data-dir=${profile}`],
      cwd: DESKTOP_ROOT,
      env
    })
    page = await electronApp.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await page.bringToFront()
    await expect.poll(() => page.evaluate(() => document.visibilityState)).toBe('visible')
  })

  test.afterEach(async () => {
    try {
      await electronApp?.close()
    } finally {
      await mockServer?.close()
    }
  })

  test('1-2. Authentication & Dashboard (KPIs, Recharts Donut, Quick Actions)', async () => {
    await expect(page.locator('h1')).toContainText('Đăng nhập')
    await loginAs('e2e_admin', 'mock-pass')

    await expect(page.locator('.dashboard-donut')).toBeVisible()
    await expect(page.getByText('ESP32-01')).toBeVisible()
    await expect(page.getByText('Thao tác nhanh')).toBeVisible()
    const permission = await page.evaluate(async () => {
      const status = await navigator.permissions.query({ name: 'geolocation' })
      return status.state
    })
    expect(permission).toBe('denied')
  })

  test('3 & 8. Parking Monitor & Reports share occupancy cache (1 request)', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    await page.getByRole('button', { name: /Live · 3s/i }).click()
    await expect(page.getByRole('button', { name: /Tạm dừng/i })).toBeVisible()
    const hitsBefore = mockServer.occupancyHits

    await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
    await expect(page.locator('h1')).toHaveText('Bãi đỗ xe')
    await expect(page.getByText('S1')).toBeVisible()

    await page.getByRole('link', { name: 'Báo cáo' }).first().click()
    await expect(page.locator('h1')).toHaveText('Báo cáo')
    await expect(page.getByRole('heading', { name: 'Phiên vào trong kỳ', exact: true })).toBeVisible()
    expect(mockServer.occupancyHits - hitsBefore).toBeLessThanOrEqual(1)

    await page.getByRole('button', { name: /Tạm dừng/i }).click()
    await expect(page.getByRole('button', { name: /Live · 3s/i })).toBeVisible()
  })

  test('paused polling keeps fresh telemetry until the sensor snapshot expires', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
    await page.getByRole('button', { name: /Live · 3s/i }).click()
    try {
      await page.getByRole('button', { name: 'Làm mới' }).click()
      const snapshot = page.getByRole('button', { name: /S1.*Còn trống/i })
      await expect(snapshot).toBeVisible()
      const hits = mockServer.occupancyHits
      await page.waitForTimeout(3_500)
      await expect(snapshot).toBeVisible({ timeout: 500 })
      expect(mockServer.occupancyHits).toBe(hits)
      await expect(page.getByRole('button', { name: /S1.*Chưa xác định/i })).toBeVisible({
        timeout: 14_000
      })
      expect(mockServer.occupancyHits).toBe(hits)
    } finally {
      await page.getByRole('button', { name: /Tạm dừng/i }).click()
    }
  })

  test('4-7 & 9. Entry/Exit, RFID CRUD, Users, IoT Devices, and System Logs', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    await page.getByRole('link', { name: 'Xe vào / ra' }).first().click()
    await expect(page.locator('h1')).toHaveText('Xe vào / ra')
    await expect(page.getByRole('button', { name: /Xuất CSV/i })).toBeEnabled()
    const session = page.getByRole('row').filter({
      has: page.getByRole('cell', { name: 'E2E-CARD-001', exact: true })
    })
    await expect(session).toContainText('OPEN')
    mockServer.closeParkingSession()
    await expect(session).toContainText('CLOSED', { timeout: 15_000 })

    await page.getByRole('link', { name: 'Thẻ RFID' }).first().click()
    await expect(page.locator('h1')).toHaveText('Thẻ RFID')
    await expect(page.getByText('E2E-CARD-001')).toBeVisible()
    await expect(page.getByRole('button', { name: /Xuất CSV/i })).toBeEnabled()

    await page.getByRole('link', { name: 'Người dùng' }).first().click()
    await expect(page.locator('h1')).toHaveText('Người dùng')
    await expect(page.getByText('e2e_user')).toBeVisible()
    await expect(page.getByRole('button', { name: /Xuất CSV/i })).toBeEnabled()

    await page.getByRole('link', { name: 'Thiết bị IoT' }).first().click()
    await expect(page.locator('h1')).toHaveText('Thiết bị IoT')
    await expect(page.getByText('ESP32-01')).toBeVisible()
    await expect(page.getByRole('button', { name: /Xuất CSV/i })).toBeEnabled()

    await page.getByRole('link', { name: 'Nhật ký hệ thống' }).first().click()
    await expect(page.locator('h1')).toHaveText('Nhật ký hệ thống')
    await expect(page.getByText('CARD_STATUS_CHANGED')).toBeVisible()
  })

  test('10-11 & 14. Settings Tabs, Live Monitoring toggle, Native Tabs, Shortcuts & Responsive 1024x700', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    await page.getByRole('link', { name: 'Cài đặt' }).first().click()
    await expect(page.locator('h1')).toHaveText('Cài đặt')

    await page.getByRole('tab', { name: /Giám sát trực tiếp/i }).click()
    await expect(page.getByText(/Chu kỳ cập nhật bãi đỗ xe/i)).toBeVisible()

    const livePill = page.getByRole('button', { name: /Live · 3s/i })
    await livePill.click()
    await expect(page.getByRole('button', { name: /Tạm dừng/i })).toBeVisible()
    await page.getByRole('button', { name: /Tạm dừng/i }).click()
    await expect(page.getByRole('button', { name: /Live · 3s/i })).toBeVisible()

    await page.getByLabel('Chu kỳ bãi đỗ').selectOption('60000')
    await expect(page.getByRole('button', { name: /Live · 60s/i })).toBeVisible()
    await page.getByLabel('Chu kỳ bãi đỗ').selectOption('2000')
    await expect(page.getByRole('button', { name: /Live · 2s/i })).toBeVisible()
    await page.getByRole('button', { name: 'Khôi phục mặc định' }).click()
    await expect(page.getByRole('button', { name: /Live · 3s/i })).toBeVisible()

    await page.getByRole('tab', { name: 'Thông báo', exact: true }).click()
    await expect(page.getByLabel('Bật thông báo Desktop')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Gửi thông báo thử' })).toBeEnabled()

    await page.getByRole('tab', { name: 'Desktop', exact: true }).click()
    const bgToggle = page.getByLabel('Giám sát nền khi ẩn cửa sổ')
    await expect(bgToggle).not.toBeChecked()
    await bgToggle.check()
    await expect(bgToggle).toBeChecked()
    await bgToggle.uncheck()
    await expect(bgToggle).not.toBeChecked()
    await expect(page.getByRole('button', { name: 'Thoát ứng dụng' })).toBeVisible()

    await page.getByRole('tab', { name: 'Giới thiệu', exact: true }).click()
    await expect(page.getByText('Đã tích hợp (Day 14 Native Features)')).toBeVisible()

    await page.keyboard.press('Control+2')
    await expect(page.locator('h1')).toHaveText('Bãi đỗ xe')
    await page.keyboard.press('Control+,')
    await expect(page.locator('h1')).toHaveText('Cài đặt')

    await page.locator('label', { hasText: 'Tối' }).first().click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.setSize(1024, 700)
    })
    const noOverflow = await page.evaluate(() => {
      const el = document.querySelector('.shell-content')
      return el ? el.scrollWidth <= el.clientWidth + 1 : false
    })
    expect(noOverflow).toBe(true)
  })

  test('Parking Monitor polls fresh telemetry and reconnects without a manual refresh', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
    await expect(page.getByRole('button', { name: /S1.*Còn trống/i })).toBeVisible()

    const hitsBefore = mockServer.occupancyHits
    mockServer.setFirstSlotOccupied(true)
    try {
      await expect.poll(() => mockServer.occupancyHits).toBeGreaterThan(hitsBefore)
      await expect(page.getByRole('button', { name: /S1.*Đang sử dụng/i })).toBeVisible({
        timeout: 10_000
      })
      mockServer.setDisconnected(true)
      await expect(page.getByText(/Không thể cập nhật/i)).toBeVisible({ timeout: 12_000 })
      await expect(page.getByRole('button', { name: /S1.*Chưa xác định/i })).toBeVisible()
      mockServer.setFirstSlotOccupied(false)
      mockServer.setDisconnected(false)
      await expect(page.getByRole('button', { name: /S1.*Còn trống/i })).toBeVisible({
        timeout: 15_000
      })
      await expect(page.getByText(/Không thể cập nhật/i)).toBeHidden()
    } finally {
      mockServer.setFirstSlotOccupied(false)
      mockServer.setDisconnected(false)
    }
  })

  test('13. Cache isolation & RBAC when switching from ADMIN to USER', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    await page.getByRole('button', { name: 'Đăng xuất' }).first().click()
    await expect(page.locator('h1')).toContainText('Đăng nhập')

    await loginAs('e2e_user', 'mock-pass')
    await expect(page.getByRole('link', { name: 'Người dùng' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Thiết bị IoT' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Nhật ký hệ thống' })).toHaveCount(0)
  })
  test('login reports an unavailable backend and succeeds after recovery', async () => {
    await expect(page.locator('h1')).toHaveText('Đăng nhập')
    mockServer.setDisconnected(true)
    try {
      await page.getByLabel(/Tên đăng nhập/i).fill('e2e_user')
      await page.getByLabel(/^Mật khẩu/i).fill('mock-pass')
      await page.getByRole('button', { name: 'Đăng nhập' }).click()
      await expect(page.getByText('Máy chủ đang gặp lỗi. Hãy thử lại sau.')).toBeVisible()
    } finally {
      mockServer.setDisconnected(false)
    }
    await loginAs('e2e_user', 'mock-pass')
  })

  test('redesign fits the supported viewports in both themes', async () => {
    await loginAs('e2e_admin', 'mock-pass')
    const testInfo = test.info()
    test.setTimeout(120_000)
    const runtimeErrors: string[] = []
    const collectError = (error: Error): void => {
      runtimeErrors.push(error.message)
    }
    page.on('pageerror', collectError)
    const cdp = await page.context().newCDPSession(page)
    try {
      const sizes = [
        [1920, 1080],
        [1600, 900],
        [1440, 900],
        [1366, 768],
        [1280, 800],
        [1024, 700]
      ]
      for (const theme of ['light', 'dark'] as const) {
        await page.locator(`label:has(#header-theme-${theme})`).click()
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        for (const [width, height] of sizes) {
          await cdp.send('Emulation.setDeviceMetricsOverride', {
            width,
            height,
            deviceScaleFactor: 1,
            mobile: false
          })
          for (const [route, selector] of [
            ['overview', '.dashboard-primary'],
            ['parking', '.parking-workspace']
          ]) {
            await page
              .getByRole('link', {
                name: route === 'overview' ? 'Tổng quan' : 'Bãi đỗ xe',
                exact: true
              })
              .first()
              .click()
            await expect(page.locator(selector)).toBeVisible()
            const geometry = await page.evaluate(() => {
              const main = document.querySelector('.shell-content')!
              const header = document.querySelector('.shell-topbar')!
              return {
                width: window.innerWidth,
                height: window.innerHeight,
                fits:
                  document.documentElement.scrollWidth <= innerWidth &&
                  main.scrollWidth <= main.clientWidth + 1 &&
                  header.scrollWidth <= header.clientWidth + 1
              }
            })
            expect(geometry, `${route} · ${theme} · ${width}×${height}`).toEqual({
              width,
              height,
              fits: true
            })
            await page.screenshot({
              path: testInfo.outputPath(`${route}-${theme}-${width}x${height}.png`),
              scale: 'css',
              maskColor: '#64748b',
              mask: [page.locator('.shell-user-name'), page.locator('.shell-sidebar-profile')]
            })
          }
        }
      }

      await page.getByRole('link', { name: 'Cài đặt', exact: true }).click()
      const appearance = page.getByRole('tab', { name: 'Giao diện', exact: true })
      await appearance.focus()
      await appearance.press('ArrowRight')
      await expect(page.getByRole('tab', { name: 'Giám sát trực tiếp', exact: true })).toBeFocused()
      await expect(page.getByRole('tabpanel')).toBeVisible()
      expect(runtimeErrors).toEqual([])
    } finally {
      page.off('pageerror', collectError)
      await cdp.send('Emulation.clearDeviceMetricsOverride')
      await cdp.detach()
    }
  })
})
