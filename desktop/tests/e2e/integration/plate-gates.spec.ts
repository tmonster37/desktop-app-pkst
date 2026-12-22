import { _electron as electron, expect, test } from '@playwright/test'

test('operator sees the Wokwi session and rejected exit', async () => {
  test.skip(process.env.PLATE_E2E !== '1', 'Requires isolated plate preview with Blue Card scans')
  const env = { ...process.env, PARKING_API_BASE_URL: 'http://127.0.0.1:18300' }
  delete env.PARKING_TEST_ADMIN_PASS
  delete env.ELECTRON_RUN_AS_NODE
  const app = await electron.launch({ args: ['.', '--user-data-dir=' + test.info().outputPath('profile')], env })
  try {
    const page = await app.firstWindow()
    await page.locator('.landing-cta-primary').click()
    await page.getByLabel(/Tên đăng nhập/i).fill(process.env.PARKING_TEST_ADMIN_USER!)
    await page.getByLabel(/^Mật khẩu/i).fill(process.env.PARKING_TEST_ADMIN_PASS!)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await page.getByRole('link', { name: 'Xe vào / ra' }).first().click()
    const row = page.locator('tbody tr', { hasText: '01020304' }).first()
    await expect(row).toContainText('30F71578')
    await expect(row).toContainText('CLOSED')
    await row.getByRole('button', { name: 'Chi tiết' }).click()
    await expect(page.getByText('30F71578', { exact: true })).toHaveCount(3)
    await page.screenshot({ path: test.info().outputPath('entry.png') })
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Lượt quét RFID' }).click()
    await expect(page.getByText('Biển số không khớp lượt vào').first()).toBeVisible()
    await page.screenshot({ path: test.info().outputPath('mismatch.png') })
  } finally {
    await app.close()
  }
})
