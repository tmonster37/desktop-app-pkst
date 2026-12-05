import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { app } from 'electron'
import { waitFor } from './fixtures/login.mjs'

const account = {
  id: randomUUID(),
  username: 'fixture.admin',
  fullName: 'Fixture Admin',
  phone: null,
  role: 'ADMIN',
  status: 'ACTIVE',
  createdAt: new Date().toISOString()
}
const owner = {
  ...account,
  id: randomUUID(),
  username: 'fixture.user',
  fullName: 'Fixture User',
  role: 'USER'
}
const password = 'fixture-password-123'
const csrf = randomUUID()
const card = {
  id: randomUUID(),
  uid: 'A1B2C3D4',
  ownerId: owner.id,
  ownerName: owner.fullName,
  status: 'ENABLED',
  effectiveStatus: 'ACTIVE',
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
  hasOpenSession: false,
  createdAt: new Date().toISOString()
}
const parkingSession = {
  id: randomUUID(),
  cardId: card.id,
  cardUid: card.uid,
  ownerId: owner.id,
  ownerName: owner.fullName,
  status: 'OPEN',
  entryAt: new Date().toISOString(),
  exitAt: null,
  closureType: null
}
const scan = {
  id: randomUUID(),
  eventId: randomUUID(),
  deviceCode: 'ESP32-01',
  gate: 'IN',
  cardUid: card.uid,
  decision: 'ALLOW',
  reason: 'CARD_VALID',
  sessionId: parkingSession.id,
  receivedAt: new Date().toISOString()
}
const hits = []
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  /** @returns {import('node:http').ServerResponse} */
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const json = (status, value) =>
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value))
  const authed = req.headers.cookie?.includes('JSESSIONID=day10')
  if (url.pathname === '/api/v1/auth/csrf') {
    res.setHeader(
      'Set-Cookie',
      authed ? 'JSESSIONID=day10; Path=/; HttpOnly' : 'JSESSIONID=preflight; Path=/; HttpOnly'
    )
    return json(200, { headerName: 'X-CSRF-TOKEN', token: csrf })
  }
  if (url.pathname === '/api/v1/auth/login') {
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (
      !req.headers.cookie?.includes('JSESSIONID=preflight') ||
      req.headers['x-csrf-token'] !== csrf ||
      JSON.parse(raw).password !== password
    )
      return json(403, { code: 'FORBIDDEN' })
    res.setHeader('Set-Cookie', 'JSESSIONID=day10; Path=/; HttpOnly')
    return json(200, account)
  }
  if (!authed) return json(401, { code: 'AUTH_REQUIRED' })
  if (url.pathname === '/api/v1/me') return json(200, account)
  if (url.pathname === '/api/v1/parking/occupancy')
    return json(200, {
      capacity: 0,
      occupiedCount: 0,
      freeCount: 0,
      unknownCount: 0,
      openSessionCount: 0,
      admissionAvailable: null,
      stale: false,
      updatedAt: null,
      serverTime: new Date().toISOString(),
      slots: []
    })
  if (url.pathname === '/api/v1/devices/summary')
    return json(200, {
      code: 'ESP32-01',
      status: 'NEVER_SEEN',
      lastSeenAt: null,
      serverTime: new Date().toISOString()
    })
  const pages = {
    '/api/v1/parking/sessions': [parkingSession],
    '/api/v1/admin/access-events': [scan],
    '/api/v1/cards': [card],
    '/api/v1/admin/users': [owner]
  }
  if (req.method === 'GET' && url.pathname in pages) {
    if (url.searchParams.get('decision') === 'DENY') return json(403, { code: 'FORBIDDEN' })
    hits.push(url.pathname + url.search)
    return json(200, {
      items: pages[url.pathname],
      page: Number(url.searchParams.get('page') ?? 0),
      size: Number(url.searchParams.get('size') ?? 20),
      totalElements: 1,
      totalPages: 1
    })
  }
  if (['POST', 'PATCH'].includes(req.method)) {
    if (req.headers['x-csrf-token'] !== csrf) return json(403, { code: 'CSRF_INVALID' })
    let raw = ''
    for await (const chunk of req) raw += chunk
    hits.push(req.method + ' ' + url.pathname + ' ' + raw)
    if (url.pathname === '/api/v1/admin/cards' || url.pathname.includes('/cards/'))
      return json(req.method === 'POST' ? 201 : 200, card)
    if (url.pathname === '/api/v1/admin/users' || url.pathname.includes('/users/'))
      return json(req.method === 'POST' ? 201 : 200, owner)
  }
  return json(404, { code: 'NOT_FOUND' })
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
process.env.PARKING_API_BASE_URL = 'http://127.0.0.1:' + server.address().port
process.env.PARKING_API_TIMEOUT = '4000'
app.setPath('userData', mkdtempSync(join(tmpdir(), 'parking-day10-')))
const timer = setTimeout(() => {
  console.error('Day 10 smoke timed out')
  app.exit(1)
}, 40000)
app.once('browser-window-created', (_, window) =>
  window.once('ready-to-show', async () => {
    const run = window.webContents.executeJavaScript.bind(window.webContents)
    try {
      await waitFor(run, 'location.hash', '#/login')
      await run(
        `(() => { const u=document.querySelector('#login-username'), p=document.querySelector('#login-password'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(u,'fixture.admin'); u.dispatchEvent(new Event('input',{bubbles:true})); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(p,'${password}'); p.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('form').requestSubmit() })()`
      )
      await waitFor(run, 'location.hash', '#/dashboard', 160)
      for (const [path, title] of [
        ['parking-sessions', 'Xe vào / ra'],
        ['cards', 'Thẻ RFID'],
        ['users', 'Người dùng']
      ]) {
        await run(`location.hash='#/${path}'`)
        await waitFor(run, "document.querySelector('h1')?.textContent", title)
        await waitFor(
          run,
          "document.querySelector('.ds-table tbody tr')?.textContent?.includes('Fixture') || document.querySelector('.ds-table tbody tr')?.textContent?.includes('A1B2C3D4')",
          true
        )
        for (const [w, h] of [
          [1440, 900],
          [1024, 700]
        ]) {
          window.setSize(w, h)
          const theme = w === 1440 ? 'light' : 'dark'
          await run(`document.querySelector('#header-theme-${theme}').click()`)
          await waitFor(run, 'document.documentElement.dataset.theme', theme)
          assert.equal(
            await run(
              "document.querySelector('.shell-content').scrollWidth <= document.querySelector('.shell-content').clientWidth + 1"
            ),
            true
          )
        }
      }
      const api = 'parkingDesktop.backend'
      const read = await run(
        `${api}.managementRead('scans',{page:0,size:20,gate:'IN'},crypto.randomUUID())`
      )
      assert.equal(read.ok, true)
      assert.equal(read.data.items[0].decision, 'ALLOW')
      assert.ok(hits.some((v) => v.includes('/admin/access-events') && v.includes('gate=IN')))
      const written = await run(
        `${api}.managementWrite('cardStatus',{id:'${card.id}',status:'BLOCKED',reason:'Kiểm tra thẻ không hợp lệ'},crypto.randomUUID())`
      )
      assert.equal(written.ok, true)
      assert.ok(hits.some((v) => v.startsWith('PATCH /api/v1/admin/cards/')))
      assert.equal(
        (
          await run(
            `${api}.managementWrite('createCard',{uid:'AABBCCDD',ownerId:'${owner.id}'},crypto.randomUUID())`
          )
        ).ok,
        true
      )
      assert.equal(
        (
          await run(
            `${api}.managementWrite('createUser',{username:'new.user',initialPassword:'valid-password-123',fullName:'New User',phone:null},crypto.randomUUID())`
          )
        ).ok,
        true
      )
      assert.equal(
        (
          await run(
            `${api}.managementWrite('updateUser',{id:'${owner.id}',fullName:'Updated User',phone:null,status:'ACTIVE'},crypto.randomUUID())`
          )
        ).ok,
        true
      )
      assert.ok(hits.some((v) => v.startsWith('POST /api/v1/admin/cards ')))
      assert.ok(hits.some((v) => v.startsWith('POST /api/v1/admin/users ')))
      assert.ok(hits.some((v) => v.startsWith('PATCH /api/v1/admin/users/')))
      const invalid = await run(
        `${api}.managementWrite('createCard',{uid:'bad',ownerId:'oops'},crypto.randomUUID())`
      )
      assert.equal(invalid.ok, false)
      assert.equal(invalid.error.kind, 'invalid-request')
      const denied = await run(
        `${api}.managementRead('scans',{page:0,size:20,decision:'DENY'},crypto.randomUUID())`
      )
      assert.equal(denied.error.kind, 'forbidden')
      assert.equal(await run("document.querySelector('h1')?.textContent"), 'Người dùng')
      console.log('PASS: Day 10 management UI, read/write IPC, CSRF and Windows layout (fixture)')
      app.exit(0)
    } catch (error) {
      console.error(error)
      app.exit(1)
    } finally {
      clearTimeout(timer)
      server.closeAllConnections()
      server.close()
    }
  })
)
await import('../out/main/index.js')
