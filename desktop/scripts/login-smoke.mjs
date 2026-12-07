import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { app } from 'electron'
import { verifyParkingMonitor } from './fixtures/parking.mjs'
import {
  fillLogin,
  fixtureCredentials,
  signInForSmoke,
  startLoginFixture,
  waitFor
} from './fixtures/login.mjs'

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-login-')))
const live = process.env.PARKING_REAL_API_URL
const fixture = live ? undefined : await startLoginFixture()
let liveCredentials
if (live) {
  liveCredentials = {
    username: process.env.PARKING_TEST_USERNAME,
    password: process.env.PARKING_TEST_PASSWORD
  }
  if (!(liveCredentials.username && liveCredentials.password))
    throw new Error('Missing disposable test credentials')
  delete process.env.PARKING_TEST_USERNAME
  delete process.env.PARKING_TEST_PASSWORD
  process.env.PARKING_API_BASE_URL = live
  process.env.PARKING_API_TIMEOUT = '4000'
}

const timer = setTimeout(() => {
  console.error('Desktop login smoke timed out')
  app.exit(1)
}, 55000)
app.once('browser-window-created', (_, window) => {
  window.once('ready-to-show', async () => {
    const contents = window.webContents
    const run = contents.executeJavaScript.bind(contents)
    const disabled = "document.querySelector('form button[type=submit]')?.disabled"
    const feedback = "document.querySelector('.auth-feedback')?.textContent"
    try {
      await waitFor(run, 'location.hash', '#/login')
      await waitFor(run, "document.querySelector('h1')?.textContent", 'Đăng nhập')
      assert.equal(await run("Boolean(document.querySelector('aside nav, .shell-topbar'))"), false)
      await run("location.hash='/cards'")
      await waitFor(run, 'location.hash', '#/login')
      await run("location.hash='/parking'")
      await waitFor(run, 'location.hash', '#/login')
      if (fixture) assert.equal(fixture.occupancyReads, 0)
      const blocked = await run("parkingDesktop.backend.read('cards', crypto.randomUUID())")
      assert.equal(blocked.error.kind, 'unauthorized')
      await waitFor(run, disabled, false)

      if (fixture) {
        for (const [w, h, theme] of [
          [1440, 900, 'light'],
          [1024, 700, 'dark']
        ]) {
          window.setSize(w, h)
          const [actualWidth, actualHeight] = window.getSize()
          assert.ok(Math.abs(actualWidth - w) <= 2 && Math.abs(actualHeight - h) <= 2)
          await run(`document.querySelector('#login-theme-${theme}').click()`)
          await waitFor(run, 'document.documentElement.dataset.theme', theme)
          assert.ok(
            await run(
              'document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'
            )
          )
          assert.ok(
            await run(
              "document.querySelector('form button[type=submit]').getBoundingClientRect().bottom < innerHeight"
            )
          )
          writeFileSync(
            join('out', `day06-login-${w}-${theme}.png`),
            (await contents.capturePage()).toPNG()
          )
        }
        await run("document.querySelector('form').requestSubmit()")
        await waitFor(
          run,
          "document.querySelector('#login-username-error')?.textContent",
          'Nhập tên đăng nhập.'
        )
        await waitFor(
          run,
          "document.querySelector('#login-password-error')?.textContent",
          'Nhập mật khẩu.'
        )
        await waitFor(run, 'document.activeElement.id', 'login-username')
        assert.equal(fixture.attempts, 0)
        await run("document.querySelector('.auth-password-toggle').click()")
        assert.equal(await run("document.querySelector('#login-password').type"), 'text')
        await run("document.querySelector('.auth-password-toggle').click()")
        assert.equal(await run("document.querySelector('#login-password').type"), 'password')

        for (const [mode, message] of [
          ['invalid-password', 'Tên đăng nhập hoặc mật khẩu không đúng.'],
          ['disabled', 'Tên đăng nhập hoặc mật khẩu không đúng.'],
          [
            'unauthorized',
            'Không xác minh được phiên đăng nhập. Hãy thử lại hoặc kiểm tra cấu hình cookie của backend.'
          ],
          ['forbidden', 'Máy chủ từ chối đăng nhập. Liên hệ quản trị viên nếu lỗi tiếp tục.'],
          ['limited', 'Bạn đã thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.'],
          ['offline', 'Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ backend.'],
          ['timeout', 'Máy chủ phản hồi quá chậm. Hãy kiểm tra kết nối và thử lại.'],
          ['server', 'Máy chủ đang gặp lỗi. Hãy thử lại sau.'],
          ['invalid', 'Phản hồi đăng nhập không hợp lệ. Hãy kiểm tra địa chỉ backend.'],
          [
            'no-cookie',
            'Không xác minh được phiên đăng nhập. Hãy thử lại hoặc kiểm tra cấu hình cookie của backend.'
          ]
        ]) {
          fixture.setMode(mode)
          if (mode === 'disabled')
            await run("document.querySelector('.auth-password-toggle').click()")
          await fillLogin(
            run,
            mode === 'invalid-password'
              ? { ...fixtureCredentials, password: 'incorrect-fixture' }
              : fixtureCredentials
          )
          await run("document.querySelector('form').requestSubmit()")
          await waitFor(run, feedback, message)
          await waitFor(run, disabled, false)
          assert.equal(await run('location.hash'), '#/login')
          assert.equal(await run("document.querySelector('#login-password').value.length"), 0)
          assert.equal(await run("document.querySelector('#login-password').type"), 'password')
        }
        const before = fixture.attempts
        fixture.setMode('slow')
        await fillLogin(run)
        window.focus()
        contents.focus()
        await run("document.querySelector('#login-password').focus()")
        contents.debugger.attach('1.3')
        try {
          const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
          await contents.debugger.sendCommand('Input.dispatchKeyEvent', {
            ...enter,
            type: 'rawKeyDown'
          })
          await contents.debugger.sendCommand('Input.dispatchKeyEvent', {
            ...enter,
            type: 'char',
            text: '\r'
          })
          await contents.debugger.sendCommand('Input.dispatchKeyEvent', { ...enter, type: 'keyUp' })
        } finally {
          contents.debugger.detach()
        }
        await waitFor(run, disabled, true)
        await run("document.querySelector('form').requestSubmit(); location.hash='/cards'")
        await waitFor(run, 'location.hash', '#/login')
        await waitFor(run, 'location.hash', '#/dashboard')
        assert.equal(fixture.attempts, before + 1)
        assert.equal(fixture.verified, 1)
      } else {
        await signInForSmoke(run, liveCredentials)
      }

      const profile = await run("parkingDesktop.backend.read('currentUser', crypto.randomUUID())")
      assert.equal(profile.ok, true)
      if (fixture) {
        await waitFor(
          run,
          "document.querySelector('.dashboard-stats')?.textContent.includes('Chưa xác định')",
          true
        )
        for (const [width, height, theme] of [
          [1440, 900, 'light'],
          [1024, 700, 'dark']
        ]) {
          window.setSize(width, height)
          await run(`document.querySelector('#header-theme-${theme}').click()`)
          await waitFor(run, 'document.documentElement.dataset.theme', theme)
          await run(
            "Promise.all(document.querySelector('.dashboard-page button').getAnimations().map(animation => animation.finished.catch(() => {})))"
          )
          assert.equal(
            await run(
              'document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'
            ),
            true
          )
          writeFileSync(
            join('out', `day08-dashboard-${width}.png`),
            (await contents.capturePage()).toPNG()
          )
        }
        assert.equal(
          await run("document.querySelector('.dashboard-rate strong')?.textContent"),
          '—'
        )
        assert.deepEqual(
          await run(
            "Array.from(document.querySelectorAll('.dashboard-chart-legend strong'), item => item.textContent)"
          ),
          ['1', '0', '1']
        )
        await run('document.querySelector(\'[aria-label="Hoạt động gần đây"] a\').click()')
        await waitFor(run, 'location.hash', '#/parking-sessions')
        await run("location.hash = '#/dashboard'")
        await waitFor(run, 'location.hash', '#/dashboard')
        await waitFor(
          run,
          "document.querySelector('.dashboard-device')?.textContent.includes('ESP32-01')",
          true
        )
        await waitFor(
          run,
          'document.querySelector(\'[aria-label="Thẻ RFID"] .dashboard-card-count strong\')?.textContent',
          '0'
        )
        await waitFor(
          run,
          "document.querySelector('[aria-label=\"Hoạt động gần đây\"]')?.textContent.includes('Chưa có phiên gửi xe')",
          true
        )
        await run("document.querySelector('.shell-live-pill[aria-pressed=true]')?.click()")
        await waitFor(
          run,
          "document.querySelector('.dashboard-page .ds-page-header button')?.disabled",
          false
        )
        const beforeRefresh = fixture.occupancyReads
        await run(
          "document.querySelector('.dashboard-page .ds-page-header button').click(); document.querySelector('.dashboard-page .ds-page-header button').click()"
        )
        await waitFor(() => fixture.occupancyReads > beforeRefresh, '', true)
        await waitFor(
          run,
          "document.querySelector('.dashboard-page .ds-page-header button')?.disabled",
          false
        )
        assert.equal(fixture.occupancyReads - beforeRefresh, 1)
        fixture.setDeviceOffline(true)
        await run("document.querySelector('.dashboard-page .ds-page-header button').click()")
        await waitFor(
          run,
          'document.querySelector(\'[aria-label="Thiết bị IoT"] [role=alert]\') !== null',
          true
        )
        assert.equal(await run("document.querySelector('.dashboard-stats') !== null"), true)
        fixture.setDeviceOffline(false)
        await waitFor(
          run,
          "document.querySelector('.dashboard-page .ds-page-header button')?.disabled",
          false
        )
        fixture.setDashboardOffline(true)
        await run("document.querySelector('.dashboard-page .ds-page-header button').click()")
        await waitFor(
          run,
          "document.querySelector('.dashboard-section [role=alert]') !== null",
          true
        )
        await waitFor(
          run,
          "document.querySelector('.dashboard-page .ds-page-header button')?.disabled",
          false
        )
        fixture.setDashboardOffline(false)
        await run("document.querySelector('.dashboard-page .ds-page-header button').click()")
        await waitFor(run, "document.querySelector('.dashboard-donut') !== null", true)
        await waitFor(run, "document.querySelector('.dashboard-device') !== null", true)
        await verifyParkingMonitor(fixture, run, window)
        await run("document.querySelector('.shell-live-pill[aria-pressed=false]')?.click()")
      }
      assert.equal(profile.data.username, liveCredentials?.username ?? fixtureCredentials.username)
      assert.equal(
        await run("document.querySelector('.shell-user-name')?.textContent"),
        `${profile.data.fullName} · ${profile.data.role}`
      )
      assert.equal(
        await run(
          "document.querySelector('.shell-navigation')?.textContent.includes('Người dùng')"
        ),
        profile.data.role === 'ADMIN'
      )
      await run("location.hash = '#/users'")
      await waitFor(run, 'location.hash', profile.data.role === 'ADMIN' ? '#/users' : '#/403')
      await run("location.hash = '#/dashboard'")
      assert.equal(
        await run('Object.values(localStorage).some(v => /JSESSIONID|X-CSRF-TOKEN/.test(v))'),
        false
      )
      if (live) {
        await run("location.hash = '#/parking'")
        await waitFor(
          run,
          "document.querySelectorAll('.parking-slot[data-state]').length > 0",
          true
        )
        await run("location.hash = '#/dashboard'")
        await waitFor(run, "Boolean(document.querySelector('.dashboard-stats'))", true)
        await waitFor(run, "Boolean(document.querySelector('.dashboard-device'))", true)
        await waitFor(
          run,
          'Boolean(document.querySelector(\'[aria-label="Thẻ RFID"] .dashboard-card-count strong\'))',
          true
        )
        const slots = await run("parkingDesktop.backend.read('occupancy', crypto.randomUUID())")
        assert.equal(slots.ok, true)
        assert.ok(slots.data.slots.length)
      }
      const reloaded = once(contents, 'did-finish-load')
      contents.reload()
      await reloaded
      await waitFor(run, 'location.hash', '#/dashboard')
      await waitFor(run, "Boolean(document.querySelector('.shell-topbar'))", true)
      assert.equal(
        await run("parkingDesktop.backend.read('currentUser', crypto.randomUUID()).then(r=>r.ok)"),
        true
      )
      if (fixture) {
        fixture.setMeStatus(403)
        assert.equal(
          await run(
            "parkingDesktop.backend.read('currentUser', crypto.randomUUID()).then(r=>r.error.kind)"
          ),
          'forbidden'
        )
        assert.equal(await run('location.hash'), '#/dashboard')
        fixture.setMeStatus(401)
        assert.equal(
          await run(
            "parkingDesktop.backend.read('currentUser', crypto.randomUUID()).then(r=>r.error.kind)"
          ),
          'unauthorized'
        )
        await run("window.dispatchEvent(new Event('parking:session-expired'))")
        await waitFor(run, 'location.hash', '#/login')
        assert.equal(
          await run("document.querySelector('[role=alert]')?.textContent"),
          'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
        )
        fixture.setMeStatus(200)
        await signInForSmoke(run)
        fixture.setLogoutOffline(true)
        await run("document.querySelector('.shell-topbar-actions button:last-child').click()")
        await waitFor(run, 'location.hash', '#/login')
        await waitFor(
          run,
          "parkingDesktop.backend.read('currentUser', crypto.randomUUID()).then(r=>r.ok)",
          false
        )
        fixture.setLogoutOffline(false)
        await signInForSmoke(run)
      }
      await run("document.querySelector('.shell-topbar-actions button:last-child').click()")
      await waitFor(run, 'location.hash', '#/login')
      assert.equal(
        await run("parkingDesktop.backend.read('currentUser', crypto.randomUUID()).then(r=>r.ok)"),
        false
      )
      if (fixture) await waitFor(() => fixture.logouts >= 1, '', true)
      console.log(
        'PASS: Windows login UI, guard, authenticated session and reload (' +
          (live ? 'Spring Boot' : 'HTTP fixture') +
          ')'
      )
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    } finally {
      clearTimeout(timer)
      fixture?.close()
    }
  })
})
await import('../out/main/index.js')
