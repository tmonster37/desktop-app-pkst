import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { _electron as electron, expect, request, test } from '@playwright/test'

const root = join(__dirname, '..', '..', '..')
const backend = process.env.PARKING_TEST_BACKEND_URL
const admin = process.env.PARKING_TEST_ADMIN_USER
const password = process.env.PARKING_TEST_ADMIN_PASS

test('current Desktop loads bookings and cash reports from an isolated backend', async () => {
  test.skip(!backend || !admin || !password, 'Isolated backend and admin credentials required')
  const env = { ...process.env, PARKING_API_BASE_URL: backend }
  delete env.ELECTRON_RUN_AS_NODE
  const app = await electron.launch({
    args: [join(root, 'out', 'main', 'index.js'), '--user-data-dir=' + test.info().outputPath('profile')],
    cwd: root, env
  })
  const api = await request.newContext({ baseURL: backend })
  try {
    const page = await app.firstWindow()
    await page.getByLabel(/Tên đăng nhập/i).fill(admin!)
    await page.getByLabel(/^Mật khẩu/i).fill(password!)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(page.locator('h1')).toHaveText('Tổng quan')
    await page.getByRole('link', { name: 'Xe vào / ra', exact: true }).first().click()
    await page.getByRole('button', { name: 'Tải lịch đặt chỗ' }).click()
    await expect(page.getByText('Không có lịch đặt.')).toBeVisible()
    const loginToken = await (await api.get('/api/v1/auth/csrf')).json()
    expect((await api.post('/api/v1/auth/login', {
      data: { username: admin, password },
      headers: { [loginToken.headerName]: loginToken.token }
    })).ok()).toBe(true)
    const window = { startAt: new Date(Date.now() + 14_400_000).toISOString(),
      endAt: new Date(Date.now() + 18_000_000).toISOString() }
    const slots = await (await api.get('/api/v1/parking/availability?' + new URLSearchParams(window))).json()
    const token = await (await api.get('/api/v1/auth/csrf')).json()
    const created = await api.post('/api/v1/bookings', {
      data: { ...window, slotId: slots[0].id, vehicleType: 'CAR', requestKey: randomUUID() },
      headers: { [token.headerName]: token.token }
    })
    expect(created.status()).toBe(201)
    const booking = await created.json()
    await expect(page.getByText(booking.id, { exact: false })).toBeVisible({ timeout: 7000 })
    await page.getByRole('link', { name: 'Báo cáo', exact: true }).first().click()
    await page.getByRole('button', { name: 'Tải báo cáo tiền mặt' }).click()
    await expect(page.getByRole('columnheader', { name: 'Tiền mặt', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Xuất CSV tiền mặt' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Ghi nhận tiền mặt' })).toHaveCount(0)
  } finally {
    await api.dispose()
    await app.close()
  }
})
