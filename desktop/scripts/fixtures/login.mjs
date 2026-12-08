import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'

const csrfToken = 'a43d621e-da7f-4cb4-891d-b7eac482f493'
const user = {
  id: '00000000-0000-0000-0000-000000000001',
  username: 'fixture.staff',
  fullName: 'Fixture Staff',
  phone: null,
  role: 'USER',
  status: 'ACTIVE',
  createdAt: '2026-12-04T04:00:00Z'
}

export const fixtureCredentials = { username: user.username, password: '  ' + randomUUID() + '  ' }

/** @returns {Promise<void>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function waitFor(run, expression, expected, attempts = 80) {
  for (let i = 0; i < attempts; i++) {
    if ((await run(expression)) === expected) return
    await delay(50)
  }
  assert.equal(await run(expression), expected, expression)
}

/** @returns {Promise<void>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function fillLogin(run, credentials = fixtureCredentials) {
  await run(`(() => {
    document.querySelector('#login-username').value = ${JSON.stringify(credentials.username)}
    document.querySelector('#login-password').value = ${JSON.stringify(credentials.password)}
  })()`)
}

/** @returns {Promise<void>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function signInForSmoke(run, credentials = fixtureCredentials) {
  await waitFor(run, 'location.hash', '#/login')
  await waitFor(run, "document.querySelector('form button[type=submit]')?.disabled", false)
  await fillLogin(run, credentials)
  await run("document.querySelector('form').requestSubmit()")
  await waitFor(run, 'location.hash', '#/dashboard', 160)
}

/** @returns {Promise<unknown>} */
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export async function startLoginFixture() {
  let mode = 'success'
  let probeStatus = 200
  let meStatus = 200
  let logoutOffline = false
  let attempts = 0
  let verified = 0
  let logouts = 0
  let cookieSeen = false
  let rejectedPaths = 0
  let occupancyReads = 0
  let deviceOffline = false
  let dashboardOffline = false
  let parkingMode = 'default'
  const server = createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json')
    const cookies = request.headers.cookie ?? ''
    /** @returns {import('node:http').ServerResponse} */
    // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
    const json = (status, data) => response.writeHead(status).end(JSON.stringify(data))
    if (request.url === '/api/v1/auth/csrf') {
      cookieSeen ||= cookies.includes('JSESSIONID=fixture-preflight')
      if (probeStatus === 0) return request.socket.destroy()
      if (probeStatus !== 200) return json(probeStatus, { code: 'FIXTURE_ERROR' })
      if (!cookies.includes('JSESSIONID=fixture-authenticated'))
        response.setHeader(
          'Set-Cookie',
          'JSESSIONID=fixture-preflight; Path=/; HttpOnly; SameSite=Lax'
        )
      return json(200, { headerName: 'X-CSRF-TOKEN', token: csrfToken })
    }
    if (request.url === '/api/v1/me') {
      if (meStatus !== 200)
        return json(meStatus, { code: meStatus === 403 ? 'FORBIDDEN' : 'AUTH_REQUIRED' })
      if (!cookies.includes('JSESSIONID=fixture-authenticated')) {
        return json(401, { code: 'AUTH_REQUIRED' })
      }
      verified++
      return json(200, user)
    }
    if (cookies.includes('JSESSIONID=fixture-authenticated')) {
      if (request.url === '/api/v1/parking/occupancy') {
        occupancyReads++
        if (dashboardOffline) return request.socket.destroy()
        if (parkingMode === 'forbidden') return json(403, { code: 'FORBIDDEN' })
        if (parkingMode === 'invalid') return json(200, { capacity: 3 })
        if (parkingMode === 'timeout') return
        const now = new Date().toISOString()
        const slots =
          parkingMode === 'empty'
            ? []
            : [
                { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: now },
                { slotId: 'S2', state: 'UNKNOWN', reportedState: 'FREE', reportedAt: now }
              ]
        if (parkingMode === 'expanded') {
          slots.push({ slotId: 'S-17', state: 'FREE', reportedState: 'FREE', reportedAt: now })
        }
        return json(200, {
          capacity: slots.length,
          occupiedCount: slots.filter((slot) => slot.state === 'OCCUPIED').length,
          freeCount: slots.filter((slot) => slot.state === 'FREE').length,
          unknownCount: slots.filter((slot) => slot.state === 'UNKNOWN').length,
          openSessionCount: slots.length ? 1 : 0,
          admissionAvailable: null,
          stale: false,
          updatedAt: slots.length ? now : null,
          serverTime: now,
          slots
        })
      }
      if (request.url === '/api/v1/devices/summary') {
        if (dashboardOffline) return request.socket.destroy()
        if (deviceOffline) return json(503, { code: 'DEVICE_UNAVAILABLE' })
        return json(200, {
          code: 'ESP32-01',
          status: 'OFFLINE',
          lastSeenAt: null,
          serverTime: '2026-12-04T04:00:00Z'
        })
      }
      if (
        request.url === '/api/v1/cards?effectiveStatus=ACTIVE&size=1' ||
        request.url === '/api/v1/parking/sessions'
      ) {
        if (dashboardOffline) return request.socket.destroy()
        return json(200, { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
      }
    }
    if (request.url === '/api/v1/auth/logout' && request.method === 'POST') {
      if (
        !cookies.includes('JSESSIONID=fixture-authenticated') ||
        request.headers['x-csrf-token'] !== csrfToken
      ) {
        return json(403, { code: 'CSRF_INVALID' })
      }
      if (logoutOffline) return request.socket.destroy()
      logouts++
      return response.writeHead(204).end()
    }
    if (request.url === '/api/v1/auth/login' && request.method === 'POST') {
      attempts++
      const behavior = mode
      let raw = ''
      for await (const chunk of request) raw += chunk
      const credentials = JSON.parse(raw)
      if (
        !cookies.includes('JSESSIONID=fixture-preflight') ||
        request.headers['x-csrf-token'] !== csrfToken
      ) {
        return json(403, { code: 'CSRF_INVALID' })
      }
      if (behavior === 'timeout') return
      if (behavior === 'offline') return request.socket.destroy()
      if (behavior === 'slow') await delay(350)
      if (behavior === 'unauthorized') return json(401, { code: 'AUTH_REQUIRED' })
      if (behavior === 'forbidden') return json(403, { code: 'FORBIDDEN' })
      if (behavior === 'limited') return json(429, { code: 'LOGIN_RATE_LIMITED' })
      if (behavior === 'server') return json(500, { code: 'FIXTURE_ERROR' })
      if (
        behavior === 'disabled' ||
        credentials.username !== user.username ||
        credentials.password !== fixtureCredentials.password
      ) {
        return json(401, { code: 'INVALID_CREDENTIALS' })
      }
      if (behavior !== 'no-cookie') {
        response.setHeader(
          'Set-Cookie',
          'JSESSIONID=fixture-authenticated; Path=/; HttpOnly; SameSite=Lax'
        )
      }
      return json(200, behavior === 'invalid' ? { role: 'ADMIN' } : user)
    }
    rejectedPaths++
    return json(404, {})
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  process.env.PARKING_API_BASE_URL = url
  process.env.PARKING_API_TIMEOUT = '1500'
  return {
    url,
    get attempts() {
      return attempts
    },
    get verified() {
      return verified
    },
    get logouts() {
      return logouts
    },
    get cookieSeen() {
      return cookieSeen
    },
    get rejectedPaths() {
      return rejectedPaths
    },
    get occupancyReads() {
      return occupancyReads
    },
    setParkingMode: (next) => {
      parkingMode = next
    },
    setDeviceOffline: (next) => {
      deviceOffline = next
    },
    setDashboardOffline: (next) => {
      dashboardOffline = next
    },
    setMode: (next) => {
      mode = next
    },
    setProbeStatus: (next) => {
      probeStatus = next
    },
    setMeStatus: (next) => {
      meStatus = next
    },
    setLogoutOffline: (next) => {
      logoutOffline = next
    },
    close: () => {
      server.closeAllConnections()
      server.close()
    }
  }
}
