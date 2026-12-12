import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test'

const executablePath = process.env.PARKING_TEST_PACKAGED_EXE
const backend = process.env.PARKING_TEST_BACKEND_URL
const username = process.env.PARKING_TEST_ADMIN_USER
const password = process.env.PARKING_TEST_ADMIN_PASS

test('packaged login uses a saved server after starting a new process', async () => {
  test.skip(!executablePath || !backend || !username || !password, 'Packaged executable and isolated backend required')
  const env = { ...process.env }
  delete env.PARKING_API_BASE_URL
  delete env.PARKING_API_TIMEOUT
  delete env.ELECTRON_RUN_AS_NODE
  const profile = test.info().outputPath('server-editor-profile')
  const launch = (): Promise<ElectronApplication> =>
    electron.launch({ executablePath, args: [`--user-data-dir=${profile}`], env })
  let app = await launch()
  try {
    const first = await app.firstWindow()
    await first.getByText('Cấu hình máy chủ', { exact: true }).click()
    const address = first.getByLabel('URL máy chủ')
    await address.fill('http://remote.example')
    await first.getByRole('button', { name: 'Lưu và thoát' }).click()
    await expect(first.getByText(/Không lưu được/)).toBeVisible()
    await address.fill(backend!)
    const closed = app.waitForEvent('close')
    await first.getByRole('button', { name: 'Lưu và thoát' }).click()
    await closed
    app = await launch()
    const reopened = await app.firstWindow()
    await expect(reopened.getByText(backend!, { exact: true })).toBeVisible()
    await reopened.getByLabel(/Tên đăng nhập/i).fill(username!)
    await reopened.getByLabel(/^Mật khẩu/i).fill(password!)
    await reopened.getByRole('button', { name: 'Đăng nhập' }).click()
    await expect(reopened.getByRole('heading', { name: 'Tổng quan' })).toBeVisible()
  } finally {
    await app.close()
  }
})
