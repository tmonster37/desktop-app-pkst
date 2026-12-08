import { join } from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'

const DESKTOP_ROOT = join(__dirname, '..', '..', '..')
const MAIN_ENTRY = join(DESKTOP_ROOT, 'out', 'main', 'index.js')

const BACKEND_URL = process.env.PARKING_TEST_BACKEND_URL
const ADMIN_USER = process.env.PARKING_TEST_ADMIN_USER
const ADMIN_PASS = process.env.PARKING_TEST_ADMIN_PASS

test.describe('MAIN Smart Parking Desktop — Real Backend Integration', () => {
  test.skip(
    !BACKEND_URL || !ADMIN_USER || !ADMIN_PASS,
    'Skipped: set PARKING_TEST_BACKEND_URL, PARKING_TEST_ADMIN_USER, PARKING_TEST_ADMIN_PASS to run against an isolated test backend.'
  )

  test('logs in against real backend, loads Dashboard & Parking Monitor, and logs out', async () => {
    const env = { ...process.env, PARKING_API_BASE_URL: BACKEND_URL }
    delete env.ELECTRON_RUN_AS_NODE

    const app = await electron.launch({
      args: [MAIN_ENTRY],
      cwd: DESKTOP_ROOT,
      env
    })

    try {
      const page = await app.firstWindow()
      await page.waitForLoadState('domcontentloaded')

      await page.getByLabel(/Tên đăng nhập/i).fill(ADMIN_USER!)
      await page.getByLabel(/^Mật khẩu/i).fill(ADMIN_PASS!)
      await page.getByRole('button', { name: 'Đăng nhập' }).click()

      await expect(page.locator('h1')).toHaveText('Tổng quan')
      await expect(page.locator('.dashboard-donut')).toBeVisible()

      await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
      await expect(page.locator('h1')).toHaveText('Bãi đỗ xe')

      await page.getByRole('button', { name: 'Đăng xuất' }).first().click()
      await expect(page.locator('h1')).toContainText('Đăng nhập')
    } finally {
      await app.close()
    }
  })
})
