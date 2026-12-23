import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { registerHooks } from 'node:module'
import { after, before, test } from 'node:test'
import { QueryClient } from '@tanstack/react-query'

// Run the actual TS modules with Node, resolving extensionless Vite imports.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      context.parentURL?.endsWith('.ts') &&
      /^\.\.?\//.test(specifier) &&
      !/\.[a-z]+$/i.test(specifier)
    ) {
      return nextResolve(specifier + '.ts', context)
    }
    return nextResolve(specifier, context)
  }
})
const { createHttpClient } = await import('../src/main/api/client.ts')
const { readApiConfig } = await import('../src/main/api/config.ts')
const { backendSchemas } = await import('../src/shared/apiContracts.ts')
const { createBackend } = await import('../src/main/api/backend.ts')
const { createLogin } = await import('../src/main/api/login.ts')
const { canSendLogin } = await import('../src/shared/authContract.ts')
const { canAccessRoute } = await import('../src/shared/routePermissions.ts')
const { occupancyMetrics, occupancyFreshFor, occupancySnapshot } =
  await import('../src/renderer/src/pages/dashboardMetrics.ts')

test('admin routes are hidden from USER and available to ADMIN', () => {
  for (const path of ['/users', '/devices', '/logs']) {
    assert.equal(canAccessRoute(path, 'USER'), false)
    assert.equal(canAccessRoute(path, 'ADMIN'), true)
  }
  assert.equal(canAccessRoute('/dashboard', 'USER'), true)
})

const { ApiRequestError, authService } = await import('../src/renderer/src/api/services.ts')
const { queryDefaults } = await import('../src/renderer/src/api/queryDefaults.ts')

let mode = 'success'
let retryAfterHeader = null
let hits = 0
let origin
const server = createServer((req, res) => {
  hits++
  assert.equal(req.headers.accept, 'application/json')
  if (mode === 'slow') return
  if (mode === 'redirect') return res.writeHead(302, { Location: '/never-follow' }).end()
  if (mode === 'empty') return res.writeHead(204).end()
  res.setHeader('Content-Type', 'application/json')
  if (retryAfterHeader !== null) res.setHeader('Retry-After', retryAfterHeader)
  if (typeof mode === 'number') {
    return res
      .writeHead(mode)
      .end(JSON.stringify({ code: 'TEST_ERROR', message: 'private detail' }))
  }
  if (mode === 'invalid') return res.end('{}')
  res.end(
    JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'a43d621e-da7f-4cb4-891d-b7eac482f493' })
  )
})

before(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  origin = 'http://127.0.0.1:' + server.address().port
})
after(() => {
  server.closeAllConnections()
  server.close()
})

test('audit contract removes raw before and after JSON before renderer use', () => {
  const id = 'a43d621e-da7f-4cb4-891d-b7eac482f493'
  const result = backendSchemas.systemLogs.parse({
    items: [
      {
        id,
        actorType: 'ADMIN',
        actorId: id,
        action: 'CARD_STATUS_CHANGED',
        entityType: 'CARD',
        entityId: id,
        beforeJson: '{"password":"secret"}',
        afterJson: '{"deviceKey":"secret"}',
        reason: null,
        createdAt: '2026-12-05T00:00:00Z'
      }
    ],
    page: 0,
    size: 1,
    totalElements: 1,
    totalPages: 1
  })
  assert.equal(result.items[0].beforeJson, null)
  assert.equal(result.items[0].afterJson, null)
  assert.doesNotMatch(JSON.stringify(result), /secret/)
})
test('config normalizes origins and rejects unsafe input', () => {
  assert.deepEqual(readApiConfig(origin + '/', '1000', false), {
    state: 'configured',
    baseUrl: origin,
    timeoutMs: 1000
  })
  assert.equal(readApiConfig('', '', false).state, 'missing')
  for (const url of [
    'file:///tmp/a',
    'https://user:secret@backend.test',
    'https://backend.test/a',
    'http://backend.test',
    'http://127.evil.example',
    'https://backend.test?'
  ]) {
    assert.equal(readApiConfig(url, '', true).state, 'invalid')
  }
  assert.equal(readApiConfig('http://192.168.1.10:8080', '', true).state, 'configured')
  assert.equal(readApiConfig('http://192.168.1.10:8080', '', false).state, 'invalid')
  assert.equal(readApiConfig('https://parking.example', '0', false).state, 'invalid')
  assert.equal(canSendLogin(origin), true)
  assert.equal(canSendLogin('https://parking.example'), true)
  assert.equal(canSendLogin('http://192.168.1.10:8080'), false)
})

test('HTTP fixture validates probe, status codes, 204, recovery and redirect block', async () => {
  const config = readApiConfig(origin, '1000', false)
  const send = createHttpClient(config, fetch)
  const backend = createBackend(send)
  mode = 'success'
  const connected = await backend('probe')
  assert.deepEqual(connected.data, null)
  assert.equal(connected.httpStatus, 200)
  assert.doesNotMatch(JSON.stringify(connected), /a43d621e-da7f-4cb4-891d-b7eac482f493/)
  mode = 'empty'
  assert.deepEqual(await send('/empty'), { ok: true, data: null, httpStatus: 204 })
  for (const [status, kind] of [
    [400, 'invalid-request'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [409, 'conflict'],
    [429, 'rate-limited'],
    [500, 'server'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [504, 'unavailable']
  ]) {
    mode = status
    const result = await backend('probe')
    assert.deepEqual(result.error, { kind, httpStatus: status, code: 'TEST_ERROR' })
  }
  mode = 429
  retryAfterHeader = '7'
  assert.deepEqual((await backend('probe')).error, {
    kind: 'rate-limited',
    httpStatus: 429,
    code: 'TEST_ERROR',
    retryAfterMs: 7000
  })
  retryAfterHeader = 'invalid-header'
  assert.deepEqual((await backend('probe')).error, {
    kind: 'rate-limited',
    httpStatus: 429,
    code: 'TEST_ERROR'
  })
  retryAfterHeader = null
  mode = 'invalid'
  assert.equal((await backend('probe')).error.kind, 'invalid-response')
  mode = 'redirect'
  const beforeRedirect = hits
  assert.equal((await backend('probe')).error.kind, 'invalid-response')
  assert.equal(hits, beforeRedirect + 1)
  mode = 'success'
  assert.equal((await backend('probe')).ok, true)
})

test('request timeout, abort and network failure are distinct', async () => {
  mode = 'slow'
  const config = readApiConfig(origin, '250', false)
  const send = createHttpClient(config, fetch)
  assert.equal((await send('/slow')).error.kind, 'timeout')
  const abort = new AbortController()
  const pending = send('/slow', { signal: abort.signal })
  abort.abort()
  assert.equal((await pending).error.kind, 'cancelled')
  const disconnected = createHttpClient(config, async () => {
    throw new TypeError('private error')
  })
  assert.deepEqual((await disconnected('/')).error, { kind: 'network' })
})

test('valid exceptional payment receipt retains nullable provider values', () => {
  const item = {
    id: '00000000-0000-0000-0000-000000000001',
    provider: 'payos',
    transactionRef: null,
    orderId: null,
    providerOrderCode: -1,
    amountVnd: null,
    currency: null,
    paidAt: null,
    processingStatus: 'UNMATCHED',
    receivedAt: '2026-12-04T04:00:00Z'
  }
  assert.deepEqual(
    backendSchemas.paymentReceipts.parse({
      items: [item],
      page: 0,
      size: 20,
      totalElements: 1,
      totalPages: 1
    }).items,
    [item]
  )
})

test('login verifies a new session and clears it on failed authentication', async () => {
  const user = {
    id: '00000000-0000-0000-0000-000000000001',
    username: 'staff01',
    fullName: 'Test Staff',
    phone: null,
    role: 'USER',
    status: 'ACTIVE',
    licensePlates: [],
    createdAt: '2026-12-04T04:00:00Z'
  }
  let signedIn = false
  let sessionClears = 0
  const calls = []
  /** @returns {Promise<unknown>} */
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const send = async (path, options) => {
    calls.push(path)
    if (path.endsWith('/csrf'))
      return {
        ok: true,
        httpStatus: 200,
        data: {
          headerName: 'X-CSRF-TOKEN',
          token: 'a43d621e-da7f-4cb4-891d-b7eac482f493'
        }
      }
    if (path.endsWith('/login')) {
      assert.equal(options.method, 'POST')
      assert.equal(options.csrf.token, 'a43d621e-da7f-4cb4-891d-b7eac482f493')
      assert.equal(options.body.password, '  fixture only  ')
      return { ok: true, httpStatus: 200, data: user }
    }
    if (!signedIn) return { ok: false, error: { kind: 'unauthorized', httpStatus: 401 } }
    return { ok: true, httpStatus: 200, data: user }
  }
  const login = createLogin(send, async () => {
    sessionClears++
  })
  const credentials = { username: 'staff01', password: '  fixture only  ' }
  assert.equal((await login(credentials)).error.kind, 'unauthorized')
  assert.equal(sessionClears, 2)
  signedIn = true
  assert.deepEqual((await login(credentials)).data, user)
  assert.equal(sessionClears, 3)
  assert.deepEqual(
    calls,
    [...Array(2)].flatMap(() => ['/api/v1/auth/csrf', '/api/v1/auth/login', '/api/v1/me'])
  )
})

test('query cache shares fresh results and never retries authorization errors', async () => {
  const queryClient = new QueryClient({ defaultOptions: queryDefaults })
  let requests = 0
  const run = { queryKey: ['api', 'test'], queryFn: async () => ++requests }
  assert.deepEqual(
    await Promise.all([queryClient.fetchQuery(run), queryClient.fetchQuery(run)]),
    [1, 1]
  )
  assert.equal(await queryClient.fetchQuery(run), 1)
  assert.equal(queryDefaults.queries.retry(0, new ApiRequestError({ kind: 'unauthorized' })), false)
  assert.equal(queryDefaults.queries.retry(0, new ApiRequestError({ kind: 'network' })), true)
  assert.equal(queryDefaults.queries.retry(1, new ApiRequestError({ kind: 'network' })), false)
  assert.equal(queryDefaults.mutations.retry, false)
  queryClient.clear()
})

test('renderer expires session on 401 but keeps it on 403', async () => {
  const previousWindow = globalThis.window
  const ui = new EventTarget()
  let expired = 0
  ui.addEventListener('parking:session-expired', () => expired++)
  let kind = 'forbidden'
  ui.parkingDesktop = {
    backend: {
      read: async () => ({ ok: false, error: { kind } }),
      cancel: () => {}
    }
  }
  globalThis.window = ui
  try {
    await assert.rejects(authService.currentUser(), (error) => error.details.kind === 'forbidden')
    assert.equal(expired, 0)
    kind = 'unauthorized'
    await assert.rejects(
      authService.currentUser(),
      (error) => error.details.kind === 'unauthorized'
    )
    assert.equal(expired, 1)
  } finally {
    globalThis.window = previousWindow
  }
})

test('dashboard occupancy excludes unknown and inconsistent readings', () => {
  const occupied = { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: null }
  const free = { slotId: 'S2', state: 'FREE', reportedState: 'FREE', reportedAt: null }
  const unknown = { ...free, state: 'UNKNOWN', reportedState: 'UNKNOWN' }
  const base = {
    capacity: 2,
    occupiedCount: 1,
    freeCount: 1,
    unknownCount: 0,
    openSessionCount: 1,
    admissionAvailable: 1,
    stale: false,
    updatedAt: null,
    serverTime: '2026-12-04T00:00:00Z',
    slots: [occupied, free]
  }
  assert.deepEqual(occupancyMetrics(base), { total: 2, rate: 50 })
  assert.deepEqual(
    occupancyMetrics({
      ...base,
      capacity: 3,
      freeCount: 2,
      slots: [...base.slots, { ...free, slotId: 'S3' }]
    }),
    { total: 3, rate: 33.3 }
  )
  assert.equal(occupancyMetrics({ ...base, stale: true }).rate, null)
  assert.equal(
    occupancyMetrics({
      ...base,
      freeCount: 0,
      unknownCount: 1,
      slots: [occupied, unknown]
    }).rate,
    null
  )
  assert.equal(occupancyMetrics({ ...base, freeCount: 2 }), null)
  assert.equal(occupancyMetrics({ ...base, slots: [occupied, { ...free, slotId: 'S1' }] }), null)
  assert.equal(occupancyFreshFor(base), 0)
  const reportedAt = '2026-12-03T23:59:50Z'
  const recent = {
    ...base,
    updatedAt: reportedAt,
    slots: base.slots.map((slot) => ({ ...slot, reportedAt }))
  }
  assert.equal(occupancyFreshFor(recent), 5_000)
  const stale = occupancySnapshot(recent, true)
  assert.deepEqual(
    stale.slots.map((slot) => slot.state),
    ['UNKNOWN', 'UNKNOWN']
  )
  assert.deepEqual(
    stale.slots.map((slot) => slot.reportedState),
    ['OCCUPIED', 'FREE']
  )
  assert.equal(stale.freeCount, 0)
  assert.equal(occupancyMetrics(stale).rate, null)
  assert.equal(
    backendSchemas.occupancy.safeParse({ ...base, slots: [{ ...occupied, state: 'OTHER' }] })
      .success,
    false
  )
  assert.deepEqual(
    occupancyMetrics({ ...base, capacity: 0, freeCount: 0, occupiedCount: 0, slots: [] }),
    { total: 0, rate: null }
  )
})

test('mutation outcomes distinguish lost confirmation from a definitive conflict', async () => {
  const { unconfirmedWriteMessage } = await import('../src/renderer/src/api/services.ts')
  for (const kind of ['network', 'timeout', 'unavailable', 'server', 'invalid-response']) {
    assert.match(unconfirmedWriteMessage(new ApiRequestError({ kind })), /chưa xác định/i)
  }
  for (const kind of ['conflict', 'forbidden', 'unauthorized']) {
    assert.equal(unconfirmedWriteMessage(new ApiRequestError({ kind })), undefined)
  }
})

test('saved connection settings are validated and runtime overrides take precedence', async () => {
  const { readServerSettings, writeServerSettings } = await import('../src/main/api/serverSettings.ts')
  const { existsSync, mkdtempSync, readFileSync, unlinkSync, rmdirSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'parking-config-'))
  const file = join(dir, 'server.json')
  try {
    assert.equal(writeServerSettings(file, 'https://parking.example/', '5000'), true)
    assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {
      url: 'https://parking.example', timeoutMs: 5000
    })
    assert.equal(writeServerSettings(file, 'http://remote.example', '5000'), false)
    assert.equal(writeServerSettings(file, 'https://user:pass@remote.example', '5000'), false)
    assert.equal(readServerSettings(file, {}, false).baseUrl, 'https://parking.example')
    assert.equal(readServerSettings(file, { url: 'http://127.0.0.1:3030' }, false).baseUrl, 'http://127.0.0.1:3030')
    assert.equal(readServerSettings(file, { url: 'file:///tmp' }, false).state, 'invalid')
    assert.equal(writeServerSettings(file, '', ''), true)
    assert.equal(readServerSettings(file, {}, false).state, 'missing')
  } finally {
    if (existsSync(file)) unlinkSync(file)
    rmdirSync(dir)
  }
})
