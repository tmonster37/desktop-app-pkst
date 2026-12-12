import { expect, request, test } from '@playwright/test'

const origin = process.env.PARKING_TEST_BACKEND_URL
const username = process.env.PARKING_TEST_ADMIN_USER
const password = process.env.PARKING_TEST_ADMIN_PASS
const Socket = WebSocket as unknown as new (
  url: URL,
  options?: { headers: Record<string, string> }
) => WebSocket

function endpoint(base: string): URL {
  const url = new URL('/api/v1/realtime/parking', base)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url
}

function onClose(socket: WebSocket): Promise<number> {
  return new Promise((resolve) => socket.addEventListener('close', (e) => resolve(e.code), { once: true }))
}

test('realtime rejects anonymous and foreign-origin handshakes, then closes on logout', async () => {
  test.skip(!origin || !username || !password, 'Backend and credentials for isolated test required')
  const url = endpoint(origin!)
  const anonymous = new Socket(url)
  expect(await onClose(anonymous)).toBe(1006)
  const api = await request.newContext({ baseURL: origin })
  try {
    const csrf = await (await api.get('/api/v1/auth/csrf')).json()
    const loggedIn = await api.post('/api/v1/auth/login', {
      headers: { [csrf.headerName]: csrf.token },
      data: { username, password }
    })
    expect(loggedIn.ok()).toBe(true)
    const session = (await api.storageState()).cookies.find(({ name }) => name === 'JSESSIONID')
    expect(Boolean(session)).toBe(true)
    const Cookie = `JSESSIONID=${session!.value}`
    const foreign = new Socket(url, { headers: { Cookie, Origin: 'https://outside.invalid' } })
    expect(await onClose(foreign)).toBe(1006)
    const authenticated = new Socket(url, { headers: { Cookie } })
    try {
      const closed = onClose(authenticated)
      const signal = await new Promise<string>((resolve, reject) => {
        authenticated.addEventListener('message', ({ data }) => resolve(String(data)), { once: true })
        authenticated.addEventListener('error', () => reject(new Error('Realtime handshake failed')), { once: true })
      })
      expect(JSON.parse(signal)).toEqual({ eventType: 'heartbeat', schemaVersion: 1 })
      const token = await (await api.get('/api/v1/auth/csrf')).json()
      expect((await api.post('/api/v1/auth/logout', {
        headers: { [token.headerName]: token.token }
      })).status()).toBe(204)
      expect(await closed).toBe(1008)
    } finally {
      authenticated.close()
    }
  } finally {
    await api.dispose()
  }
})
