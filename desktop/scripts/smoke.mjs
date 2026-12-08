import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { app, BrowserWindow } from 'electron'

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-smoke-')))
process.env.PARKING_API_BASE_URL = ''

let phase = 'window startup'
const timeout = setTimeout(() => {
  console.error('Windows Electron smoke test timed out during ' + phase)
  app.exit(1)
}, 20000)

app.once('browser-window-created', (_, window) => {
  window.once('ready-to-show', async () => {
    try {
      await new Promise((resolve) => setImmediate(resolve))
      const contents = window.webContents
      const preferences = contents.getLastWebPreferences()
      assert.equal(preferences.sandbox, true)
      assert.equal(preferences.contextIsolation, true)
      assert.equal(preferences.nodeIntegration, false)
      assert.deepEqual(window.getMinimumSize(), [1024, 700])
      assert.equal(window.isVisible(), true)
      assert.equal(window.getTitle(), 'MAIN Smart Parking')
      for (let attempt = 0; attempt < 40 && !contents.getURL().endsWith('#/login'); attempt++) {
        await delay(50)
      }
      const originalUrl = contents.getURL()
      assert.equal(new URL(originalUrl).hash, '#/login')
      const entryUrl = originalUrl.split('#')[0]
      if (process.env.ELECTRON_RENDERER_URL) {
        assert.equal(entryUrl, new URL(process.env.ELECTRON_RENDERER_URL).href)
      } else {
        assert.match(entryUrl, /^file:.*\/out\/renderer\/index\.html$/)
      }

      const state = await contents.executeJavaScript(`
        (async () => ({
          heading: document.querySelector('h1')?.textContent,
          bridge: Object.keys(window.parkingDesktop),
          backendBridge: Object.keys(window.parkingDesktop.backend),
          rawElectron: typeof window.electron,
          nodeRequire: typeof window.require,
          version: await window.parkingDesktop.getAppVersion(),
          popupDenied: window.open('about:blank') === null
        }))()
      `)
      assert.equal(state.heading, 'Đăng nhập')
      assert.deepEqual(state.bridge.sort(), ['backend', 'getAppVersion'])
      assert.deepEqual(state.backendBridge.sort(), ['cancel', 'getConfig', 'login', 'read'])
      assert.equal(state.rawElectron, 'undefined')
      assert.equal(state.nodeRequire, 'undefined')
      assert.equal(state.version, app.getVersion())
      assert.equal(state.popupDenied, true)
      assert.equal(BrowserWindow.getAllWindows().length, 1)

      phase = 'unconfigured login'
      for (let i = 0; i < 40; i++) {
        if (
          await contents.executeJavaScript(
            "document.querySelector('.auth-connection code')?.textContent === 'PARKING_API_BASE_URL'"
          )
        )
          break
        await delay(50)
      }
      assert.equal(
        await contents.executeJavaScript(
          "document.querySelector('.auth-connection code')?.textContent"
        ),
        'PARKING_API_BASE_URL'
      )
      assert.equal(
        await contents.executeJavaScript(
          "document.querySelector('form button[type=submit]').disabled"
        ),
        true
      )

      phase = 'navigation'
      const deniedNavigation = new Promise((resolve) => {
        contents.once('will-navigate', (event) => resolve(event.defaultPrevented))
      })
      void contents.executeJavaScript("location.assign('http://127.0.0.1:1/'); undefined")
      assert.equal(await deniedNavigation, true)
      assert.equal(contents.getURL(), originalUrl)

      console.log('PASS: Windows window, sandbox, preload IPC, navigation and popup policy')
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    } finally {
      clearTimeout(timeout)
    }
  })
})

// Load the built application after registering the window observer.
await import('../out/main/index.js')
