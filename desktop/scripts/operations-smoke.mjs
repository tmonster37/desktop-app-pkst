import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync, writeFileSync } from 'node:fs'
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
const device = {
  code: 'ESP32-01',
  status: 'OFFLINE',
  lastSeenAt: new Date(Date.now() - 60_000).toISOString(),
  serverTime: new Date().toISOString(),
  firmwareVersion: '1.0',
  currentBootId: null,
  uptimeMs: null
}
const order = {
  id: randomUUID(),
  cardId: card.id,
  packageCode: 'MONTH',
  durationDays: 30,
  amountVnd: 100000,
  currency: 'VND',
  paymentMode: 'mock',
  status: 'PENDING',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
  serverTime: new Date().toISOString(),
  qrPayload: null,
  checkoutUrl: null,
  paidAt: null,
  renewalAppliedAt: null,
  oldExpiresAt: null,
  newExpiresAt: null
}
const receipt = {
  id: randomUUID(),
  provider: 'mock',
  transactionRef: null,
  orderId: order.id,
  providerOrderCode: null,
  amountVnd: 100000,
  currency: 'VND',
  paidAt: null,
  processingStatus: 'RECEIVED',
  receivedAt: new Date().toISOString()
}
const audit = {
  id: randomUUID(),
  actorType: 'ADMIN',
  actorId: account.id,
  action: 'CARD_STATUS_CHANGED',
  entityType: 'CARD',
  entityId: card.id,
  beforeJson: 'secret-before',
  afterJson: 'secret-after',
  reason: null,
  createdAt: new Date().toISOString()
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
  if (url.pathname === '/api/v1/parking/occupancy') {
    hits.push(url.pathname)
    return json(200, {
      capacity: 3,
      occupiedCount: 1,
      freeCount: 1,
      unknownCount: 1,
      openSessionCount: 1,
      admissionAvailable: null,
      stale: false,
      updatedAt: new Date().toISOString(),
      serverTime: new Date().toISOString(),
      slots: [
        {
          slotId: 'S1',
          state: 'OCCUPIED',
          reportedState: 'OCCUPIED',
          reportedAt: new Date().toISOString()
        },
        {
          slotId: 'S2',
          state: 'FREE',
          reportedState: 'FREE',
          reportedAt: new Date().toISOString()
        },
        {
          slotId: 'S3',
          state: 'UNKNOWN',
          reportedState: 'UNKNOWN',
          reportedAt: new Date().toISOString()
        }
      ]
    })
  }
  if (url.pathname === '/api/v1/devices/summary')
    return json(200, {
      code: 'ESP32-01',
      status: 'NEVER_SEEN',
      lastSeenAt: null,
      serverTime: new Date().toISOString()
    })
  if (url.pathname === '/api/v1/admin/devices') return json(200, [device])
  const pages = {
    '/api/v1/parking/sessions': [parkingSession],
    '/api/v1/admin/access-events': [scan],
    '/api/v1/cards': [card],
    '/api/v1/admin/users': [owner],
    '/api/v1/renewal-orders': [order],
    '/api/v1/admin/payment-receipts': [receipt],
    '/api/v1/admin/audit-logs': [audit]
  }
  if (req.method === 'GET' && url.pathname in pages) {
    if (url.searchParams.get('decision') === 'DENY' && url.searchParams.get('size') === '20')
      return json(403, { code: 'FORBIDDEN' })
    hits.push(url.pathname + url.search)
    const items =
      url.pathname === '/api/v1/admin/access-events' &&
      ((url.searchParams.has('gate') && url.searchParams.get('gate') !== scan.gate) ||
        (url.searchParams.has('decision') && url.searchParams.get('decision') !== scan.decision))
        ? []
        : pages[url.pathname]
    return json(200, {
      items,
      page: Number(url.searchParams.get('page') ?? 0),
      size: Number(url.searchParams.get('size') ?? 20),
      totalElements: items.length,
      totalPages: items.length ? 1 : 0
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
      for (const [path, title, text] of [
        ['devices', 'Thiết bị IoT', 'ESP32-01'],
        ['reports', 'Báo cáo', 'Phiên vào trong kỳ'],
        ['transactions', 'Giao dịch', 'MONTH'],
        ['logs', 'Nhật ký hệ thống', 'CARD_STATUS_CHANGED'],
        ['settings', 'Cài đặt', 'Kết nối backend']
      ]) {
        await run(`location.hash='#/${path}'`)
        await waitFor(run, "document.querySelector('h1')?.textContent", title)
        await waitFor(
          run,
          `document.querySelector('.shell-content')?.textContent?.includes('${text}')`,
          true
        )
        if (path === 'reports') {
          await waitFor(run, "document.querySelectorAll('.operations-bar-row').length", 3)
          assert.equal(
            hits.filter((value) => value === '/api/v1/parking/occupancy').length,
            1,
            'Dashboard and Reports should share the fresh occupancy result'
          )
        }
        for (const [w, h] of [
          [1440, 900],
          [1024, 700]
        ]) {
          window.setSize(w, h)
          assert.equal(
            await run(
              "document.querySelector('.shell-content').scrollWidth <= document.querySelector('.shell-content').clientWidth + 1"
            ),
            true
          )
          if (w === 1024 || path === 'reports')
            writeFileSync(
              join('out', `day11-${path}-${w}.png`),
              (await window.webContents.capturePage()).toPNG()
            )
        }
      }
      const logs = await run(`${api}.managementRead('audit',{page:0,size:20},crypto.randomUUID())`)
      assert.equal(logs.ok, true)
      assert.equal(logs.data.items[0].beforeJson, null)
      assert.equal(logs.data.items[0].afterJson, null)
      const orders = await run(
        `${api}.managementRead('orders',{page:0,size:1,status:'PENDING'},crypto.randomUUID())`
      )
      assert.equal(orders.data.totalElements, 1)
      assert.ok(hits.some((v) => v.includes('/renewal-orders') && v.includes('status=PENDING')))
      console.log(
        'PASS: Day 11 operations screens, report source, IPC redaction and Windows layout (fixture)'
      )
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
