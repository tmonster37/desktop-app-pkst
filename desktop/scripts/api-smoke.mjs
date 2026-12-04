import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { app } from 'electron'

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-api-')))

const live = process.env.PARKING_REAL_API_URL
let status = 200
let probeCount = 0
let cookieSeen = false
let blockedRequestCount = 0
const server = createServer((request, response) => {
  response.setHeader('Content-Type', 'application/json')
  if (request.url === '/api/v1/auth/csrf') {
    probeCount++
    cookieSeen ||= Boolean(request.headers.cookie?.includes('JSESSIONID=fixture'))
    if (status === 0) return request.socket.destroy()
    if (status === -1) return
    if (status === 200) {
      response.setHeader('Set-Cookie', 'JSESSIONID=fixture; Path=/; HttpOnly; SameSite=Lax')
      return response.end(
        JSON.stringify({
          token: 'a43d621e-da7f-4cb4-891d-b7eac482f493',
          headerName: 'X-CSRF-TOKEN'
        })
      )
    }
    return response.writeHead(status).end(JSON.stringify({ code: 'FIXTURE_ERROR' }))
  }
  if (request.url === '/api/v1/me') {
    return response.writeHead(401).end(JSON.stringify({ code: 'AUTH_REQUIRED' }))
  }
  blockedRequestCount++
  response.writeHead(404).end('{}')
})
if (!live) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
}
process.env.PARKING_API_BASE_URL = live || 'http://127.0.0.1:' + server.address().port
process.env.PARKING_API_TIMEOUT = '1500'

/** @returns {Promise<void>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
async function expectValue(run, expression, expected) {
  for (let i = 0; i < 65; i++) {
    if ((await run(expression)) === expected) return
    await delay(50)
  }
  assert.equal(await run(expression), expected, expression)
}

const timeout = setTimeout(() => {
  console.error('Desktop API smoke timed out')
  app.exit(1)
}, 25000)
app.once('browser-window-created', (_, window) => {
  window.once('ready-to-show', async () => {
    try {
      const run = window.webContents.executeJavaScript.bind(window.webContents)
      const header = "document.querySelector('.shell-topbar .ds-badge')?.textContent"
      const footer = "document.querySelector('[data-status-bar] .ds-badge')?.textContent"
      await expectValue(run, header, 'Đã kết nối')
      await expectValue(run, footer, 'Đã kết nối')
      await run("location.hash = '/settings'")
      const testButton =
        "[...document.querySelectorAll('main button')].find((button) => button.textContent.trim() === 'Kiểm tra kết nối')"
      await expectValue(run, `Boolean(${testButton})`, true)
      await expectValue(
        run,
        `document.querySelector('.shell-api-address')?.textContent`,
        process.env.PARKING_API_BASE_URL
      )
      const http =
        "[...document.querySelectorAll('main dt')].find((dt) => dt.textContent === 'Mã HTTP')?.nextElementSibling?.textContent"
      assert.equal(await run(http), '200')
      const auth = await run("parkingDesktop.backend.read('currentUser', crypto.randomUUID())")
      assert.equal(auth.error.kind, 'unauthorized')
      assert.equal(auth.error.httpStatus, 401)
      const unsafe = await run(
        "parkingDesktop.backend.read('http://127.0.0.1/unsafe', crypto.randomUUID()).then(() => false, () => true)"
      )
      assert.equal(unsafe, true)
      if (!live) {
        assert.equal(probeCount, 1, 'Settings shares the cached result from Dashboard')
        window.webContents.session.enableNetworkEmulation({ offline: true })
        for (const [response, label] of [
          [403, 'Bị từ chối'],
          [503, 'Lỗi máy chủ'],
          [0, 'Mất kết nối'],
          [200, 'Đã kết nối']
        ]) {
          status = response
          await run(`${testButton}.click()`)
          await expectValue(run, header, label)
          await expectValue(run, footer, label)
          await expectValue(run, http, response ? String(response) : '—')
        }
        window.webContents.session.disableNetworkEmulation()
        status = -1
        const pending = await run(`(() => {
          const id = crypto.randomUUID()
          const result = parkingDesktop.backend.read('probe', id)
          setTimeout(() => parkingDesktop.backend.cancel(id), 100)
          return result
        })()`)
        assert.equal(pending.error.kind, 'cancelled')
        assert.equal(cookieSeen, true, 'Chromium resends the session cookie')
        assert.equal(blockedRequestCount, 0)
      }
      assert.doesNotMatch(await run('document.body.textContent'), /a43d621e|JSESSIONID/)
      console.log(
        'PASS: Windows API Settings, status bars, IPC allowlist, HTTP/session (' +
          (live ? 'Spring Boot' : 'HTTP fixture') +
          ')'
      )
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    } finally {
      clearTimeout(timeout)
      if (!live) server.close()
    }
  })
})
await import('../out/main/index.js')
