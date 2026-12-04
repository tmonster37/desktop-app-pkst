import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { waitFor } from './login.mjs'

/** @returns {Promise<void>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function verifyParkingMonitor(fixture, run, window) {
  const reads = fixture.occupancyReads
  await run("location.hash = '#/parking'")
  await waitFor(run, "document.querySelectorAll('button.parking-slot').length", 2)
  assert.equal(fixture.occupancyReads, reads)
  await run("document.querySelector('button.parking-slot').focus()")
  window.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Space' })
  window.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Space' })
  await waitFor(run, "document.querySelector('.parking-detail dd')?.textContent", 'S1')
  for (const [w, h, theme] of [
    [1440, 900, 'light'],
    [1024, 700, 'dark']
  ]) {
    window.setSize(w, h)
    await run(`document.querySelector('#header-theme-${theme}').click()`)
    await waitFor(run, 'document.documentElement.dataset.theme', theme)
    assert.equal(
      await run(
        "document.querySelector('.shell-content').scrollWidth <= document.querySelector('.shell-content').clientWidth + 1"
      ),
      true
    )
    await run('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
    await run(
      'Promise.all(document.getAnimations().filter(animation => animation instanceof CSSTransition).map(animation => animation.finished.catch(() => {})))'
    )
    writeFileSync(
      join('out', `day09-parking-${w}.png`),
      (await window.webContents.capturePage()).toPNG()
    )
  }
  await run("document.querySelector('.parking-view button:last-child').click()")
  await waitFor(run, "document.querySelectorAll('.ds-table tbody tr').length", 2)
  assert.equal(await run("document.querySelector('.parking-detail dd').textContent"), 'S1')
  await run(`(() => {
    const select = document.querySelector('.parking-filters select')
    select.value = 'UNKNOWN'
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await waitFor(run, "document.querySelectorAll('.ds-table tbody tr').length", 1)
  assert.equal(await run("document.querySelector('.ds-table tbody button').textContent"), 'S2')
  await run("document.querySelector('.parking-filters button').click()")
  await waitFor(run, "document.querySelectorAll('.ds-table tbody tr').length", 2)
  await run(`(() => {
    const input = document.querySelector('.parking-filters input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 's1')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await waitFor(run, "document.querySelectorAll('.ds-table tbody tr').length", 1)
  assert.equal(await run("document.querySelector('.ds-table tbody button').textContent"), 'S1')
  await run("document.querySelector('.parking-filters button').click()")
  assert.equal(fixture.occupancyReads, reads)
  await run("document.querySelector('.parking-view button:first-child').click()")
  fixture.setParkingMode('expanded')
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(run, "document.querySelectorAll('button.parking-slot').length", 3)
  assert.equal(
    await run("document.querySelector('button.parking-slot[data-state=FREE] strong').textContent"),
    'S-17'
  )
  fixture.setDashboardOffline(true)
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(run, "Boolean(document.querySelector('.parking-notice'))", true, 140)
  await waitFor(
    run,
    "document.querySelectorAll('button.parking-slot[data-state=UNKNOWN]').length",
    3
  )
  assert.equal(
    await run("document.querySelector('.parking-detail dd:last-child .ds-badge').textContent"),
    'Đang sử dụng'
  )
  fixture.setDashboardOffline(false)
  fixture.setParkingMode('empty')
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(
    run,
    "document.querySelector('.parking-page').textContent.includes('Bãi chưa có vị trí đỗ')",
    true
  )
  fixture.setParkingMode('default')
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(run, "document.querySelectorAll('button.parking-slot').length", 2)
  assert.equal(
    await run("document.querySelector('button.parking-slot[aria-pressed=true]') === null"),
    true
  )
  fixture.setParkingMode('forbidden')
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(
    run,
    "document.querySelector('.parking-page').textContent.includes('Bạn không có quyền xem bãi đỗ')",
    true
  )
  assert.equal(await run('location.hash'), '#/parking')
  fixture.setParkingMode('invalid')
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(
    run,
    "document.querySelector('.parking-page').textContent.includes('Dữ liệu máy chủ không hợp lệ')",
    true
  )
  fixture.setParkingMode('timeout')
  await run("document.querySelector('.parking-page .ds-page-header button').click()")
  await waitFor(
    run,
    "document.querySelector('.parking-notice')?.textContent.includes('Không thể cập nhật')",
    true,
    180
  )
  fixture.setParkingMode('default')
  await run("location.hash = '#/dashboard'")
  await waitFor(run, 'location.hash', '#/dashboard')
}
