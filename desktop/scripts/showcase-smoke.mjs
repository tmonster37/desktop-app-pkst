import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { app, nativeTheme } from 'electron'
import { signInForSmoke, startLoginFixture } from './fixtures/login.mjs'

const fixture = await startLoginFixture()

app.setPath('userData', mkdtempSync(join(tmpdir(), 'main-parking-showcase-')))

const timeout = setTimeout(() => app.exit(1), 20000)
app.once('browser-window-created', (_, window) => {
  window.once('ready-to-show', async () => {
    const contents = window.webContents
    const run = contents.executeJavaScript.bind(contents)
    try {
      if (process.env.ELECTRON_RENDERER_URL) {
        assert.equal(
          contents.getURL().split('#')[0],
          new URL(process.env.ELECTRON_RENDERER_URL).href
        )
      }
      await signInForSmoke(run)
      await run("location.hash = '/dev/components'")
      for (
        let attempt = 0;
        attempt < 20 && !(await run("Boolean(document.querySelector('.demo-shell'))"));
        attempt++
      ) {
        await delay(125)
      }
      assert.equal(window.isVisible(), true)
      assert.equal(await run("document.querySelector('h1').textContent"), 'Bộ giao diện')
      assert.equal(await run("document.querySelectorAll('tbody tr').length"), 3)
      assert.equal(
        await run("document.querySelectorAll('.demo-controls button:disabled').length"),
        2
      )
      assert.equal(await run("document.querySelector('[aria-busy=true]').disabled"), true)
      assert.equal(await run("document.querySelector('[aria-invalid=true]').validity.valid"), false)
      assert.equal(await run("document.querySelector('select').options.length"), 4)
      await run("document.querySelector('#header-theme-dark').click()")
      await delay(125)
      assert.equal(await run('document.documentElement.dataset.theme'), 'dark')
      await new Promise((resolve) => {
        contents.once('did-finish-load', resolve)
        contents.reload()
      })
      await signInForSmoke(run)
      await run("location.hash = '/dev/components'")
      for (
        let attempt = 0;
        attempt < 20 && !(await run("Boolean(document.querySelector('.demo-shell'))"));
        attempt++
      ) {
        await delay(125)
      }
      assert.equal(await run('document.documentElement.dataset.theme'), 'dark')
      await run("document.querySelector('#header-theme-light').click()")
      await delay(125)
      assert.equal(await run('document.documentElement.dataset.theme'), 'light')

      window.focus()
      contents.focus()
      contents.debugger.attach('1.3')
      await run(
        "document.querySelector('#open-dialog').focus(); document.querySelector('#open-dialog').click()"
      )
      await delay(125)
      assert.equal(await run("document.querySelector('dialog').open"), true)
      assert.equal(
        await run("document.querySelector('dialog').contains(document.activeElement)"),
        true
      )
      await contents.debugger.sendCommand('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27
      })
      await contents.debugger.sendCommand('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27
      })
      await delay(125)
      assert.equal(await run("document.querySelector('dialog').open"), false)
      assert.equal(await run('document.activeElement.id'), 'open-dialog')
      await run("document.querySelector('#open-dialog').click()")
      await delay(125)
      await run("document.querySelector('dialog footer button:last-child').click()")
      await delay(125)
      assert.match(
        await run("document.querySelector('.ds-toast [role=status]').textContent"),
        /xác nhận/
      )
      await run("document.querySelector('.ds-toast button').click()")
      await run("document.querySelector('.ds-pagination button:last-child').click()")
      await delay(125)
      assert.equal(await run("document.querySelector('tbody strong').textContent"), 'B-02')
      await run("document.querySelector('#slot-search').focus()")
      await contents.debugger.sendCommand('Input.insertText', { text: 'A-01' })
      await delay(125)
      assert.equal(await run("document.querySelectorAll('tbody tr').length"), 1)
      assert.equal(await run("document.querySelector('tbody strong').textContent"), 'A-01')
      await run("document.querySelector('#slot-search').select()")
      await contents.debugger.sendCommand('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        key: 'Backspace',
        code: 'Backspace',
        windowsVirtualKeyCode: 8
      })
      await delay(125)
      assert.equal(await run("document.querySelector('#slot-search').value"), '')
      await run("document.querySelector('.ds-tooltip button').focus()")
      assert.equal(
        await run("getComputedStyle(document.querySelector('[role=tooltip]')).display"),
        'block'
      )
      await contents.debugger.sendCommand('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        key: 'Escape',
        code: 'Escape',
        windowsVirtualKeyCode: 27
      })
      await delay(125)
      assert.equal(
        await run("getComputedStyle(document.querySelector('[role=tooltip]')).display"),
        'none'
      )

      nativeTheme.themeSource = 'dark'
      await run("document.querySelector('#header-theme-system').click()")
      await delay(125)
      assert.equal(await run('document.documentElement.dataset.theme'), 'dark')
      nativeTheme.themeSource = 'light'
      await delay(125)
      assert.equal(await run('document.documentElement.dataset.theme'), 'light')
      nativeTheme.themeSource = 'system'

      for (const [state, selector] of [
        ['loading', '#slot-table [role=status]'],
        ['empty', '#slot-table .ds-state'],
        ['error', '#slot-table [role=alert]']
      ]) {
        await run("document.querySelector('#view-" + state + "').click()")
        await delay(125)
        assert.equal(
          await run('Boolean(document.querySelector(' + JSON.stringify(selector) + '))'),
          true
        )
      }
      await run("document.querySelector('#slot-table [role=alert] button').click()")
      await delay(125)
      assert.equal(await run("document.querySelectorAll('tbody tr').length"), 3)

      for (const [width, height, theme] of [
        [1440, 900, 'light'],
        [1024, 700, 'dark']
      ]) {
        window.setSize(width, height)
        await run("document.querySelector('#header-theme-" + theme + "').click(); scrollTo(0, 0)")
        await delay(125)
        const [actualWidth, actualHeight] = window.getSize()
        assert.ok(Math.abs(actualWidth - width) <= 2 && Math.abs(actualHeight - height) <= 2)
        const contrast = await run(`
          (() => {
            const luminance = (rgb) => rgb.match(/[0-9]+/g).slice(0, 3)
              .map((value) => Number(value) / 255)
              .map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
              .reduce((total, value, i) => total + value * [.2126, .7152, .0722][i], 0)
            return [...document.querySelectorAll('.ds-badge, .ds-button[data-variant=primary]:not(:disabled), .ds-button[data-variant=danger]')]
              .map((element) => {
                const { color, backgroundColor } = getComputedStyle(element)
                const pair = [luminance(color), luminance(backgroundColor)].sort((a, b) => b - a)
                return [element.textContent.trim(), (pair[0] + .05) / (pair[1] + .05)]
              })
          })()
        `)
        assert.ok(
          contrast.every(([, ratio]) => ratio >= 4.5),
          JSON.stringify(contrast)
        )
        assert.equal(
          await run(
            'document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'
          ),
          true,
          'workspace fits without page-level horizontal scrolling'
        )
        const image = await contents.capturePage()
        assert.equal(image.isEmpty(), false)
        writeFileSync(join('out', 'day03-' + width + '-' + theme + '.png'), image.toPNG())
      }
      contents.setZoomFactor(1.25)
      await delay(125)
      assert.equal(
        await run(
          'document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'
        ),
        true
      )
      console.log(
        'PASS: Windows showcase, modal keyboard/focus, table states, search/paging, toast, tooltip, all themes, contrast and window sizes'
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
