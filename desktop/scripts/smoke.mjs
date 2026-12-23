import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { waitFor } from './fixtures/login.mjs'

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-smoke-')))
delete process.env.PARKING_API_BASE_URL
delete process.env.PARKING_API_TIMEOUT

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
      assert.equal(window.getTitle(), 'MAIN Smart Parking')
      const run = contents.executeJavaScript.bind(contents)
      await waitFor(run, "Boolean(document.querySelector('.landing-cta-primary'))", true)
      await run("document.querySelector('.landing-cta-primary').click()")
      await waitFor(run, "document.querySelector('h1')?.textContent", 'Đăng nhập')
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
      assert.deepEqual(state.bridge.sort(), ['backend', 'getAppVersion', 'native'])
      assert.deepEqual(state.backendBridge.sort(), [
        'cancel', 'getConfig', 'getOrder', 'login', 'logout', 'managementRead', 'managementWrite',
        'onRealtime', 'read', 'register', 'restore'
      ])
      assert.equal(state.rawElectron, 'undefined')
      assert.equal(state.nodeRequire, 'undefined')
      assert.equal(state.version, app.getVersion())
      assert.equal(state.popupDenied, true)
      assert.equal(BrowserWindow.getAllWindows().length, 1)

      phase = 'default backend'
      await waitFor(
        run,
        "document.querySelector('.auth-server-address')?.textContent",
        'https://main-parking-api.onrender.com'
      )
      assert.equal(await run("Boolean(document.querySelector('.auth-connection details'))"), false)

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
