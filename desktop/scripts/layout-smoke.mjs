import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { app } from 'electron'
import { signInForSmoke, startLoginFixture } from './fixtures/login.mjs'

const fixture = await startLoginFixture()

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-layout-')))

/** @returns {Promise<void>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
async function expectValue(contents, script, expected) {
  for (let attempt = 0; attempt < 40; attempt++) {
    if ((await contents.executeJavaScript(script)) === expected) return
    await delay(50)
  }
  assert.equal(await contents.executeJavaScript(script), expected, script)
}

const timeout = setTimeout(() => {
  console.error('Layout smoke timed out')
  app.exit(1)
}, 30000)
app.once('browser-window-created', (_, window) => {
  window.once('ready-to-show', async () => {
    const contents = window.webContents
    const run = contents.executeJavaScript.bind(contents)
    const heading = "document.querySelector('main h1')?.textContent"
    try {
      await signInForSmoke(run)
      await expectValue(contents, heading, 'Tổng quan')
      assert.ok(window.isVisible())
      assert.equal(await run('location.hash'), '#/dashboard')
      const dev = Boolean(process.env.ELECTRON_RENDERER_URL)
      assert.equal(await run('location.protocol'), dev ? 'http:' : 'file:')
      await expectValue(
        contents,
        `document.querySelector('[data-app-version]')?.textContent.includes(${JSON.stringify(app.getVersion())})`,
        true
      )
      await expectValue(
        contents,
        "document.querySelector('[data-status-bar] .ds-badge')?.textContent",
        'Đã kết nối'
      )

      for (const [path, label] of [
        ['/parking', 'Bãi đỗ xe'],
        ['/parking-sessions', 'Xe vào / ra'],
        ['/cards', 'Thẻ RFID'],
        ['/users', 'Người dùng'],
        ['/devices', 'Thiết bị IoT'],
        ['/transactions', 'Giao dịch'],
        ['/reports', 'Báo cáo'],
        ['/logs', 'Nhật ký hệ thống'],
        ['/settings', 'Cài đặt'],
        ['/dashboard', 'Tổng quan']
      ]) {
        await run(`document.querySelector('aside nav a[href="#${path}"]').click()`)
        await expectValue(contents, heading, label)
        assert.equal(
          await run("document.querySelector('aside [aria-current=page]').getAttribute('href')"),
          '#' + path
        )
        assert.equal(
          await run(
            "document.querySelector('[aria-label=Breadcrumb] [aria-current=page]').textContent"
          ),
          label
        )
        assert.equal(await run('document.activeElement.id'), 'page-content')
      }
      await run('history.back()')
      await expectValue(contents, heading, 'Cài đặt')
      await run('history.forward()')
      await expectValue(contents, heading, 'Tổng quan')

      await run("location.hash = '/%70arking'")
      await expectValue(contents, heading, 'Bãi đỗ xe')
      assert.equal(
        await run("document.querySelector('aside [aria-current=page]').getAttribute('href')"),
        '#/parking'
      )
      assert.equal(
        await run(
          "document.querySelector('[aria-label=Breadcrumb] [aria-current=page]').textContent"
        ),
        'Bãi đỗ xe'
      )
      await run("location.hash = '/settings'")
      await expectValue(contents, heading, 'Cài đặt')
      await run(
        "document.querySelector('#settings-theme-dark').click(); document.querySelector('#settings-sidebar').click()"
      )
      await expectValue(contents, 'document.documentElement.dataset.theme', 'dark')
      assert.equal(
        await run("document.querySelector('[data-sidebar-toggle]').getAttribute('aria-expanded')"),
        'false'
      )
      await new Promise((resolve) => {
        contents.once('did-finish-load', resolve)
        contents.reload()
      })
      await expectValue(contents, heading, 'Đăng nhập')
      await signInForSmoke(run)
      await run("location.hash = '/settings'")
      await expectValue(contents, heading, 'Cài đặt')
      assert.equal(await run('document.documentElement.dataset.theme'), 'dark')
      assert.equal(await run("document.querySelector('#header-theme-dark').checked"), true)
      assert.equal(
        await run("document.querySelector('[data-sidebar-toggle]').getAttribute('aria-expanded')"),
        'false'
      )
      assert.equal(
        await run(
          "document.querySelector('aside nav a[href=\"#/dashboard\"]').getAttribute('title')"
        ),
        'Tổng quan'
      )
      await run(
        "document.querySelector('[data-sidebar-toggle]').click(); document.querySelector('#header-theme-light').click()"
      )
      await expectValue(contents, 'document.documentElement.dataset.theme', 'light')
      assert.equal(await run("document.querySelector('#settings-sidebar').checked"), false)

      for (const [path, label, sidebar] of [
        ['/403', 'Không có quyền truy cập', true],
        ['/missing', 'Không tìm thấy trang', true],
        ['/login', 'Tổng quan', true],
        ['/dev/components', dev ? 'Bộ giao diện' : 'Không tìm thấy trang', true]
      ]) {
        await run(`location.hash = ${JSON.stringify(path)}`)
        await expectValue(contents, heading, label)
        assert.equal(await run("Boolean(document.querySelector('aside nav'))"), sidebar)
      }

      await run("location.hash = '/dashboard'")
      await expectValue(contents, heading, 'Tổng quan')
      assert.equal(
        await run('Boolean(document.querySelector(\'aside a[href="#/dev/components"]\'))'),
        dev
      )
      for (const [width, height, theme] of [
        [1440, 900, 'light'],
        [1024, 700, 'dark']
      ]) {
        window.setSize(width, height)
        await run(`document.querySelector('#header-theme-${theme}').click()`)
        await delay(120)
        const [actualWidth, actualHeight] = window.getSize()
        assert.ok(Math.abs(actualWidth - width) <= 2 && Math.abs(actualHeight - height) <= 2)
        assert.ok(
          await run(
            'document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'
          )
        )
        assert.equal(
          await run("getComputedStyle(document.querySelector('#page-content')).overflowY"),
          'auto'
        )
        assert.ok(
          await run(
            "document.querySelector('#page-content').getBoundingClientRect().bottom <= document.querySelector('[data-status-bar]').getBoundingClientRect().top + 1"
          )
        )
        const capture = await contents.capturePage()
        assert.ok(!capture.isEmpty())
        writeFileSync(join('out', 'day04-' + width + '-' + theme + '.png'), capture.toPNG())
      }
      console.log(
        'PASS: Windows layout, routes, browser history, refresh, preferences, theme and viewport sizes'
      )
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    } finally {
      clearTimeout(timeout)
      fixture.close()
    }
  })
})

await import('../out/main/index.js')
