import { join } from 'node:path'
import { _electron as electron, expect, test, type Page } from '@playwright/test'

const DESKTOP_ROOT = join(__dirname, '..', '..', '..')
const MAIN_ENTRY = join(DESKTOP_ROOT, 'out', 'main', 'index.js')

const BACKEND_URL = process.env.PARKING_TEST_BACKEND_URL
const ADMIN_USER = process.env.PARKING_TEST_ADMIN_USER
const ADMIN_PASS = process.env.PARKING_TEST_ADMIN_PASS

async function loginOnDesktop(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel(/Tên đăng nhập/i).fill(username)
  await page.getByLabel(/^Mật khẩu/i).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.locator('h1')).toHaveText('Tổng quan')
}

test.describe('MAIN Smart Parking Desktop — Day 12 Real Backend Acceptance', () => {
  test.skip(
    !BACKEND_URL || !ADMIN_USER || !ADMIN_PASS,
    'Skipped: set PARKING_TEST_BACKEND_URL, PARKING_TEST_ADMIN_USER, PARKING_TEST_ADMIN_PASS to run against an isolated test backend.'
  )

  test('verifies all 11 screens, real CRUD mutations, RBAC, cache isolation, and session lifecycle', async () => {
    const env = { ...process.env, PARKING_API_BASE_URL: BACKEND_URL }
    delete env.ELECTRON_RUN_AS_NODE

    const app = await electron.launch({
      args: [MAIN_ENTRY],
      cwd: DESKTOP_ROOT,
      env
    })

    const uniqueSuffix = Date.now().toString()
    const testUsername = `d12u_${uniqueSuffix}`
    const testUserPass = `Day12-Test!${uniqueSuffix}`
    const testUserFullName = `Day12 User ${uniqueSuffix.slice(-4)}`
    const testUserUpdatedName = `Day12 Edited ${uniqueSuffix.slice(-4)}`
    const testCardUid = ('D12' + Number(uniqueSuffix).toString(16).slice(-5)).toUpperCase()

    try {
      const page = await app.firstWindow()
      const pageErrors: string[] = []
      page.on('pageerror', (err) => pageErrors.push(err.message))
      await page.waitForLoadState('domcontentloaded')

      // 1. Login as ADMIN & verify Dashboard, Parking Monitor, Reports
      await loginOnDesktop(page, ADMIN_USER!, ADMIN_PASS!)
      await expect(page.locator('.dashboard-donut')).toBeVisible()

      await page.getByRole('link', { name: 'Bãi đỗ xe' }).first().click()
      await expect(page.locator('h1')).toHaveText('Bãi đỗ xe')

      await page.getByRole('link', { name: 'Báo cáo' }).first().click()
      await expect(page.locator('h1')).toHaveText('Báo cáo')
      await expect(page.getByRole('heading', { name: 'Phiên vào trong kỳ' })).toBeVisible()

      // 2. Users CRUD (Create USER + Read UUID + Update USER)
      await page.getByRole('link', { name: 'Người dùng' }).first().click()
      await expect(page.locator('h1')).toHaveText('Người dùng')

      await page.getByRole('button', { name: 'Thêm người dùng' }).click()
      const createUserDialog = page.getByRole('dialog', { name: 'Thêm người dùng' })
      await createUserDialog.getByLabel(/Tên đăng nhập/i).fill(testUsername)
      await createUserDialog.getByLabel(/Mật khẩu ban đầu/i).fill(testUserPass)
      await createUserDialog.getByLabel(/Họ tên/i).fill(testUserFullName)
      await createUserDialog.getByRole('button', { name: 'Lưu' }).click()
      await expect(createUserDialog).toHaveCount(0)

      await page.getByLabel(/Tìm tên hoặc tài khoản/i).fill(testUsername)
      const userRow = page.locator('tbody tr', { hasText: testUsername })
      await expect(userRow).toBeVisible()
      await userRow.getByRole('button', { name: 'Chi tiết' }).click()

      const editUserDialog = page.getByRole('dialog', { name: 'Chi tiết người dùng' })
      const idText = await editUserDialog.getByText(/^ID:\s*/).textContent()
      const createdUserId = (idText ?? '').replace(/^ID:\s*/, '').trim()
      expect(createdUserId).toMatch(/^[0-9a-f-]{36}$/i)

      await editUserDialog.getByLabel(/Họ tên/i).fill(testUserUpdatedName)
      await editUserDialog.getByRole('button', { name: 'Lưu' }).click()
      await expect(editUserDialog).toHaveCount(0)
      await expect(page.locator('tbody tr', { hasText: testUserUpdatedName })).toBeVisible()

      // 3. RFID Cards CRUD (Create Card + Lock + Unlock)
      await page.getByRole('link', { name: 'Thẻ RFID' }).first().click()
      await expect(page.locator('h1')).toHaveText('Thẻ RFID')

      await page.getByRole('button', { name: 'Thêm thẻ' }).click()
      const createCardDialog = page.getByRole('dialog', { name: 'Gán thẻ mới' })
      await createCardDialog.getByLabel(/^UID/i).fill(testCardUid)
      await createCardDialog.getByLabel(/ID chủ thẻ/i).fill(createdUserId)
      await createCardDialog.getByRole('button', { name: 'Tạo thẻ' }).click()
      await expect(createCardDialog).toHaveCount(0)

      await page.getByLabel(/Tìm UID/i).fill(testCardUid)
      const cardRow = page.locator('tbody tr', { hasText: testCardUid })
      await expect(cardRow).toBeVisible()

      // Lock card
      await cardRow.getByRole('button', { name: 'Chi tiết' }).click()
      const cardDetailDialog = page.getByRole('dialog', { name: 'Chi tiết thẻ' })
      await cardDetailDialog
        .getByLabel(/Lý do thay đổi trạng thái/i)
        .fill('Day 12 acceptance test lock card')
      await cardDetailDialog.getByRole('button', { name: 'Khóa thẻ' }).click()
      await expect(cardDetailDialog).toHaveCount(0)
      await expect(cardRow).toContainText('BLOCKED')

      // Unlock card
      await cardRow.getByRole('button', { name: 'Chi tiết' }).click()
      await cardDetailDialog
        .getByLabel(/Lý do thay đổi trạng thái/i)
        .fill('Day 12 acceptance test unlock card')
      await cardDetailDialog.getByRole('button', { name: 'Mở khóa' }).click()
      await expect(cardDetailDialog).toHaveCount(0)
      await expect(cardRow).toContainText('NOT_ACTIVATED')

      // 4. Verify remaining operational screens (Entry/Exit, IoT Devices, Transactions, System Logs, Settings)
      await page.getByRole('link', { name: 'Xe vào / ra' }).first().click()
      await expect(page.locator('h1')).toHaveText('Xe vào / ra')

      await page.getByRole('link', { name: 'Thiết bị IoT' }).first().click()
      await expect(page.locator('h1')).toHaveText('Thiết bị IoT')
      await page.getByRole('button', { name: 'Lưới' }).click()
      await page.getByRole('button', { name: 'Bảng' }).click()

      await page.getByRole('link', { name: 'Giao dịch' }).first().click()
      await expect(page.locator('h1')).toHaveText('Giao dịch')

      await page.getByRole('link', { name: 'Nhật ký hệ thống' }).first().click()
      await expect(page.locator('h1')).toHaveText('Nhật ký hệ thống')
      await expect(page.getByText('CARD_STATUS_CHANGED').first()).toBeVisible()

      await page.getByRole('link', { name: 'Cài đặt' }).first().click()
      await expect(page.locator('h1')).toHaveText('Cài đặt')
      await page.getByRole('tab', { name: /Kết nối backend/i }).click()
      await page.getByRole('button', { name: 'Kiểm tra kết nối' }).click()
      await expect(page.getByText('Đã kết nối').first()).toBeVisible()

      // 5. Logout & Switch to USER account (RBAC + Cache isolation)
      await page.getByRole('button', { name: 'Đăng xuất' }).first().click()
      await expect(page.locator('h1')).toContainText('Đăng nhập')

      await loginOnDesktop(page, testUsername, testUserPass)
      await expect(page.getByRole('link', { name: 'Người dùng' })).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Thiết bị IoT' })).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Nhật ký hệ thống' })).toHaveCount(0)

      await page.getByRole('link', { name: 'Thẻ RFID' }).first().click()
      await expect(page.locator('tbody tr', { hasText: testCardUid })).toBeVisible()

      await page.getByRole('button', { name: 'Đăng xuất' }).first().click()
      await expect(page.locator('h1')).toContainText('Đăng nhập')

      expect(pageErrors).toEqual([])
      console.log(
        JSON.stringify({
          createdUsername: testUsername,
          createdUserUpdatedName: testUserUpdatedName,
          createdCardUid: testCardUid
        })
      )
    } finally {
      await app.close()
    }
  })
})
