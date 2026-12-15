import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test'

async function openPreview(): Promise<ElectronApplication> {
  const executablePath = process.env.PARKING_TEST_PACKAGED_EXE
  const username = process.env.PARKING_TEST_ADMIN_USER
  const password = process.env.PARKING_TEST_ADMIN_PASS
  test.skip(!executablePath || !username || !password,
    'Requires packaged preview and local parking-ui35')
  const env = { ...process.env, PARKING_API_BASE_URL: 'http://127.0.0.1:18300' }
  delete env.PARKING_TEST_ADMIN_PASS
  delete env.PARKING_TEST_DEVICE_KEY
  delete env.ELECTRON_RUN_AS_NODE
  const app = await electron.launch({
    executablePath, env, args: ['--user-data-dir=' + test.info().outputPath('profile')]
  })
  return app
}

test('Wokwi live S2 reaches packaged Parking Monitor', async () => {
  test.skip(process.env.WOKWI_LIVE !== '1', 'S2 occupied required')
  const app = await openPreview()
  const username = process.env.PARKING_TEST_ADMIN_USER
  const password = process.env.PARKING_TEST_ADMIN_PASS
  try {
    const page = await app.firstWindow()
    await page.getByLabel(/Tên đăng nhập/i).fill(username!)
    await page.getByLabel(/^Mật khẩu/i).fill(password!)
    await page.getByRole('button', {name:'Đăng nhập'}).click()
    await page.getByRole('link', {name:'Bãi đỗ xe',exact:true}).first().click()
    await expect(page.getByRole('button', {name:/S2.*(Có xe|Đang sử dụng|Đã đỗ)/i})).toBeVisible({timeout:18000})
    await page.screenshot({path:test.info().outputPath('monitor.png')})
  } finally {await app.close()}
})

test('packaged operator sees completed Wokwi Blue Card session', async () => {
  test.skip(process.env.WOKWI_LIVE !== 'rfid', 'Requires a completed Blue Card simulation')
  const app = await openPreview()
  try {
    const page = await app.firstWindow()
    await page.getByLabel(/Tên đăng nhập/i).fill(process.env.PARKING_TEST_ADMIN_USER!)
    await page.getByLabel(/^Mật khẩu/i).fill(process.env.PARKING_TEST_ADMIN_PASS!)
    await page.getByRole('button', { name: 'Đăng nhập' }).click()
    await page.getByRole('link', { name: 'Xe vào / ra' }).first().click()
    const row = page.locator('tbody tr', { hasText: '01020304' }).first()
    await expect(row).toContainText('CLOSED')
    await expect(row).toContainText('Wokwi Blue Card')
    await page.screenshot({ path: test.info().outputPath('rfid.png') })
  } finally {
    await app.close()
  }
})
