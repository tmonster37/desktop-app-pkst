import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'

const executablePath = process.env.PARKING_TEST_PACKAGED_EXE

test('packaged login uses Render with a legacy server settings file', async () => {
  test.skip(!executablePath, 'Packaged executable required')
  const env = { ...process.env }
  delete env.PARKING_API_BASE_URL
  delete env.PARKING_API_TIMEOUT
  delete env.ELECTRON_RUN_AS_NODE
  const profile = test.info().outputPath('legacy-server-profile')
  await mkdir(profile, { recursive: true })
  await writeFile(
    join(profile, 'server-settings.json'),
    JSON.stringify({ url: 'http://127.0.0.1:3000', timeoutMs: 5000 })
  )
  const app = await electron.launch({ executablePath, args: [`--user-data-dir=${profile}`], env })
  try {
    const page = await app.firstWindow()
    await page.locator('.landing-cta-primary').click()
    await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
    await expect(page.getByText('https://main-parking-api.onrender.com', { exact: true })).toBeVisible()
    await expect(page.getByLabel('URL máy chủ')).toHaveCount(0)
    await expect(page.getByText('Cấu hình máy chủ', { exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => window.parkingDesktop.backend.getConfig())).toEqual({
      state: 'configured',
      baseUrl: 'https://main-parking-api.onrender.com',
      timeoutMs: 10_000
    })
    await page.getByLabel('Tên đăng nhập').fill('demo-user')
    await page.getByLabel(/^Mật khẩu/).fill('test-password')
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled()
  } finally {
    await app.close()
  }
})
