import { randomUUID } from 'node:crypto'
import { expect, request, test, type APIRequestContext, type APIResponse } from '@playwright/test'

const backend = process.env.PARKING_TEST_BACKEND_URL
const Socket = WebSocket as unknown as new (
  url: URL,
  options?: { headers: Record<string, string> }
) => WebSocket

async function post(api: APIRequestContext, path: string, data: object): Promise<APIResponse> {
  const csrf = await (await api.get('/api/v1/auth/csrf')).json()
  return api.post('/api/v1' + path, { headers: { [csrf.headerName]: csrf.token }, data })
}

test('operations sends committed owner-scoped changes to two sessions and closes on logout', async () => {
  test.skip(!backend, 'Backend for isolated operations realtime test required')
  const clients: APIRequestContext[] = []
  const sockets: WebSocket[] = []
  const url = new URL('/api/v1/realtime/operations', backend!)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  const password = 'Booking-operations-test-123456'

  async function account(username: string, register = false): Promise<APIRequestContext> {
    const api = await request.newContext({ baseURL: backend })
    clients.push(api)
    if (register) expect((await post(api, '/auth/register', { username, password, fullName: username })).status()).toBe(201)
    expect((await post(api, '/auth/login', { username, password })).ok()).toBe(true)
    return api
  }

  type Message = { eventType: string; sequence?: number; changes?: string[] }
  async function listen(api: APIRequestContext): Promise<{ ws: WebSocket; messages: Message[] }> {
    const session = (await api.storageState()).cookies.find((cookie) => cookie.name === 'JSESSIONID')
    expect(session).toBeDefined()
    const ws = new Socket(url, { headers: { Cookie: 'JSESSIONID=' + session!.value } })
    sockets.push(ws)
    const messages: Message[] = []
    ws.addEventListener('message', (event) => messages.push(JSON.parse(String(event.data))))
    await expect.poll(() => messages.some((m) => m.eventType === 'heartbeat')).toBe(true)
    return { ws, messages }
  }

  try {
    const anon = new Socket(url)
    sockets.push(anon)
    const anonymousClose = await new Promise<number>((resolve) =>
      anon.addEventListener('close', (event) => resolve(event.code), { once: true }))
    expect(anonymousClose).toBe(1006)
    const username = 'wsowner' + Date.now()
    const first = await account(username, true)
    const second = await account(username)
    const outsider = await account('wsother' + Date.now(), true)
    const one = await listen(first)
    const two = await listen(second)
    const other = await listen(outsider)
    const window = {
      startAt: new Date(Date.now() + 3_600_000).toISOString(),
      endAt: new Date(Date.now() + 7_200_000).toISOString()
    }
    const options = await (await first.get('/api/v1/parking/availability?' + new URLSearchParams(window))).json()
    const held = await post(first, '/bookings', {
      ...window, slotId: options.find((slot: { available: boolean }) => slot.available).id,
      vehicleType: 'CAR', requestKey: randomUUID()
    })
    expect(held.status()).toBe(201)
    const booking = await held.json()
    for (const client of [one, two]) {
      await expect.poll(() => client.messages.find((m) => m.changes?.includes('booking.created'))?.sequence)
        .toBeGreaterThan(0)
    }
    expect((await second.get('/api/v1/bookings/' + booking.id)).status()).toBe(200)
    expect((await outsider.get('/api/v1/bookings/' + booking.id)).status()).toBe(404)
    expect((await post(first, '/bookings/' + booking.id + '/cancel', {})).ok()).toBe(true)
    for (const client of [one, two]) {
      const earlier = client.messages.find((m) => m.changes?.includes('booking.created'))!.sequence!
      await expect.poll(() => client.messages.find((m) => m.changes?.includes('booking.cancelled'))?.sequence)
        .toBeGreaterThan(earlier)
    }
    expect(other.messages.flatMap((m) => m.changes ?? [])).not.toContain('booking.created')
    expect(other.messages.flatMap((m) => m.changes ?? [])).not.toContain('booking.cancelled')

    const closed = new Promise<number>((resolve) =>
      one.ws.addEventListener('close', (event) => resolve(event.code), { once: true }))
    expect((await post(first, '/auth/logout', {})).status()).toBe(204)
    expect(await closed).toBe(1008)
  } finally {
    sockets.forEach((socket) => socket.close())
    await Promise.all(clients.map((api) => api.dispose()))
  }
})
