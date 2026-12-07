import { join } from 'node:path'
import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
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
  test.beforeAll(async () => {
    mockServer = await startMockBackend()
    const env = { ...process.env, PARKING_API_BASE_URL: mockServer.baseUrl }
    delete env.ELECTRON_RUN_AS_NODE

    electronApp = await electron.launch({
      args: [MAIN_ENTRY],
      cwd: DESKTOP_ROOT,
      env
    })
    page = await electronApp.firstWindow()
    await page.waitForLoadState('domcontentloaded')
  })

  test.afterAll(async () => {
    await electronApp?.close()
    await mockServer?.close()
  })

  test('1-2. Authentication & Dashboard (KPIs, Recharts Donut, Quick Actions)', async () => {
    await expect(page.locator('h1')).toContainText('Đăng nhập')
    await loginAs('e2e_admin', 'mock-pass')

    await expect(page.locator('.dashboard-donut')).toBeVisible()
    await expect(page.getByText('ESP32-01')).toBeVisible()
    await expect(page.getByText('Thao tác nhanh')).toBeVisible()
  })

  test('3 & 8. Parking Monitor & Reports share occupancy cache (1 request)', async () => {
    await page.getByRole('button', { name: /Live · 3s/i }).click()
    await expect(page.getByRole('button', { name: /Tạm dừng/i })).toBeVisible()
    const hitsBefore = mockServer.occupancyHits

    await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
    await expect(page.locator('h1')).toHaveText('Bãi đỗ xe')
    await expect(page.getByText('S1')).toBeVisible()

    await page.getByRole('link', { name: 'Báo cáo' }).first().click()
    await expect(page.locator('h1')).toHaveText('Báo cáo')
    await expect(page.getByText('Phiên vào trong kỳ')).toBeVisible()
    expect(mockServer.occupancyHits - hitsBefore).toBeLessThanOrEqual(1)

    await page.getByRole('button', { name: /Tạm dừng/i }).click()
    await expect(page.getByRole('button', { name: /Live · 3s/i })).toBeVisible()
  })

  test('4-7 & 9. Entry/Exit, RFID CRUD, Users, IoT Devices, and System Logs', async () => {
    await page.getByRole('link', { name: 'Xe vào / ra' }).first().click()
    await expect(page.locator('h1')).toHaveText('Xe vào / ra')
    await expect(page.getByRole('button', { name: /Xuất CSV/i })).toBeEnabled()

    await page.getByRole('link', { name: 'Thẻ RFID' }).first().click()
    await expect(page.locator('h1')).toHaveText('Thẻ RFID')
    await expect(page.getByText('E2E-CARD-001')).toBeVisible()

    await page.getByRole('link', { name: 'Người dùng' }).first().click()
    await expect(page.locator('h1')).toHaveText('Người dùng')
    await expect(page.getByText('e2e_user')).toBeVisible()

    await page.getByRole('link', { name: 'Thiết bị IoT' }).first().click()
    await expect(page.locator('h1')).toHaveText('Thiết bị IoT')
    await expect(page.getByText('ESP32-01')).toBeVisible()

    await page.getByRole('link', { name: 'Nhật ký hệ thống' }).first().click()
    await expect(page.locator('h1')).toHaveText('Nhật ký hệ thống')
    await expect(page.getByText('CARD_STATUS_CHANGED')).toBeVisible()
  })

  test('10-11 & 14. Settings Tabs, Live Monitoring toggle, Dark Mode & Responsive 1024x700', async () => {
    await page.getByRole('link', { name: 'Cài đặt' }).first().click()
    await expect(page.locator('h1')).toHaveText('Cài đặt')

    await page.getByRole('tab', { name: /Giám sát trực tiếp/i }).click()
    await expect(page.getByText(/Chu kỳ cập nhật bãi đỗ xe/i)).toBeVisible()

    const livePill = page.getByRole('button', { name: /Live · 3s/i })
    await livePill.click()
    await expect(page.getByRole('button', { name: /Tạm dừng/i })).toBeVisible()
    await page.getByRole('button', { name: /Tạm dừng/i }).click()
    await expect(page.getByRole('button', { name: /Live · 3s/i })).toBeVisible()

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

  test('12. Backend disconnection keeps last Parking snapshot and recovers', async () => {
    await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
    await expect(page.getByText('S1')).toBeVisible()

    mockServer.setDisconnected(true)
    await page.getByRole('button', { name: 'Làm mới' }).click()
    await expect(page.getByText(/Không thể cập nhật/i)).toBeVisible()
    await expect(page.getByText('S1')).toBeVisible()

    mockServer.setDisconnected(false)
    await page.getByRole('button', { name: 'Làm mới' }).click()
    await expect(page.getByText(/Không thể cập nhật/i)).toBeHidden()
  })

  test('13. Cache isolation & RBAC when switching from ADMIN to USER', async () => {
    await page.getByRole('button', { name: 'Đăng xuất' }).first().click()
    await expect(page.locator('h1')).toContainText('Đăng nhập')

    await loginAs('e2e_user', 'mock-pass')
    await expect(page.getByRole('link', { name: 'Người dùng' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Thiết bị IoT' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Nhật ký hệ thống' })).toHaveCount(0)
  })
})
