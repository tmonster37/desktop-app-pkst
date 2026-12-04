import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app } from 'electron'
import { signInForSmoke, startLoginFixture, waitFor } from './fixtures/login.mjs'

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-api-')))
const live = process.env.PARKING_REAL_API_URL
const fixture = live ? undefined : await startLoginFixture()
if (live) process.env.PARKING_API_BASE_URL = live

const timeout = setTimeout(() => {
  console.error('Desktop API smoke timed out')
  app.exit(1)
}, 25000)
app.once('browser-window-created', (_, window) => {
  window.once('ready-to-show', async () => {
    try {
      const run = window.webContents.executeJavaScript.bind(window.webContents)
      const unsafe = await run(
        "parkingDesktop.backend.read('http://127.0.0.1/unsafe', crypto.randomUUID()).then(() => false, () => true)"
      )
      assert.equal(unsafe, true)

      if (!fixture) {
        await waitFor(
          run,
          "document.querySelector('.auth-connection .ds-badge')?.textContent",
          'Đã kết nối'
        )
        const probe = await run("parkingDesktop.backend.read('probe', crypto.randomUUID())")
        assert.equal(probe.httpStatus, 200)
      } else {
        await signInForSmoke(run)
        const header = "document.querySelector('.shell-topbar .ds-badge')?.textContent"
        const footer = "document.querySelector('[data-status-bar] .ds-badge')?.textContent"
        await waitFor(run, header, 'Đã kết nối')
        await run("location.hash = '/settings'")
        const testButton =
          "[...document.querySelectorAll('main button')].find((button) => button.textContent.trim() === 'Kiểm tra kết nối')"
        await waitFor(run, `Boolean(${testButton})`, true)
        await waitFor(run, "document.querySelector('.shell-api-address')?.textContent", fixture.url)
        const http =
          "[...document.querySelectorAll('main dt')].find((dt) => dt.textContent === 'Mã HTTP')?.nextElementSibling?.textContent"
        assert.equal(await run(http), '200')
        const auth = await run("parkingDesktop.backend.read('currentUser', crypto.randomUUID())")
        assert.equal(auth.httpStatus, 200)

        window.webContents.session.enableNetworkEmulation({ offline: true })
        for (const [code, label] of [
          [403, 'Bị từ chối'],
          [503, 'Lỗi máy chủ'],
          [0, 'Mất kết nối'],
          [200, 'Đã kết nối']
        ]) {
          fixture.setProbeStatus(code)
          await run(`${testButton}.click()`)
          await waitFor(run, header, label)
          await waitFor(run, footer, label)
          await waitFor(run, http, code ? String(code) : '—')
        }
        window.webContents.session.disableNetworkEmulation()
        assert.equal(fixture.cookieSeen, true, 'Chromium resends the session cookie')
        assert.equal(fixture.rejectedPaths, 0)
      }
      assert.doesNotMatch(await run('document.body.textContent'), /a43d621e|JSESSIONID/)
      console.log(
        'PASS: Windows API probe and IPC allowlist (' +
          (live ? 'Spring Boot' : 'HTTP fixture and Settings') +
          ')'
      )
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    } finally {
      clearTimeout(timeout)
      fixture?.close()
    }
  })
})
await import('../out/main/index.js')
