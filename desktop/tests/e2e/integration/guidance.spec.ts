import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { _electron as electron, expect, test } from '@playwright/test'

test('local operator sees guidance and loses it on stale telemetry', async ({ request }) => {
  const backend = process.env.PARKING_TEST_BACKEND_URL
  const user = process.env.PARKING_TEST_ADMIN_USER
  const password = process.env.PARKING_TEST_ADMIN_PASS
  const key = process.env.PARKING_TEST_DEVICE_KEY
  test.skip(backend !== 'http://127.0.0.1:18300' || !user || !password || !key, 'Local UI35 only')
  const root = join(__dirname, '../../..')
  const env = { ...process.env, PARKING_API_BASE_URL: backend }
  delete env.ELECTRON_RUN_AS_NODE
  delete env.PARKING_TEST_DEVICE_KEY
  delete env.PARKING_TEST_ADMIN_PASS
  const executablePath = process.env.PARKING_TEST_PACKAGED_EXE
  const app = await electron.launch({
    executablePath,
    args: [...(executablePath ? [] : [join(root, 'out/main/index.js')]), '--user-data-dir=' + test.info().outputPath('profile')],
    cwd: root, env
  })
  try {
    const page = await app.firstWindow()
    await page.getByLabel(/Tên đăng nhập/i).fill(user!)
    await page.getByLabel(/^Mật khẩu/i).fill(password!)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await page.getByRole('link', { name: 'Bãi đỗ xe', exact: true }).first().click()
    const response = await request.post(backend + '/api/v1/device/heartbeats', {
      headers: { 'X-Device-Id': 'ESP32-01', 'X-Device-Key': key! },
      data: {
        bootId: randomUUID(), seq: 1, uptimeMs: 100, firmwareVersion: 'ui-test',
        slots: ['OCCUPIED', 'FREE', 'FREE'].map((state, i) => ({ slotId: 'S' + (i + 1), state }))
      }
    })
    expect(response.ok()).toBeTruthy()
    const hint = page.getByText(/Gợi ý đỗ xe tại/)
    await expect(hint).toContainText('S2')
    await expect(hint).toHaveCount(0, { timeout: 21000 })
  } finally {
    await app.close()
  }
})
