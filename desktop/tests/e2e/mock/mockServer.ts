import { randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'

export interface MockServerController {
  baseUrl: string
  occupancyHits: number
  setDisconnected: (value: boolean) => void
  setFirstSlotOccupied: (value: boolean) => void
  resetHits: () => void
  closeParkingSession: () => void
  close: () => Promise<void>
}

const NOW = '2026-12-06T10:00:00Z'

const ADMIN_USER = {
  id: '11111111-1111-1111-1111-111111111111',
  username: 'e2e_admin',
  fullName: 'E2E Admin',
  role: 'ADMIN',
  status: 'ACTIVE',
  phone: null,
  createdAt: NOW
}

const REGULAR_USER = {
  id: '22222222-2222-2222-2222-222222222222',
  username: 'e2e_user',
  fullName: 'E2E User',
  role: 'USER',
  status: 'ACTIVE',
  phone: null,
  createdAt: NOW
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body)
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(text)
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
}

export async function startMockBackend(): Promise<MockServerController> {
  let disconnected = false
  let firstSlotOccupied = false
  let occupancyHits = 0
  let sessionClosed = false
  let currentUser: typeof ADMIN_USER | typeof REGULAR_USER | null = null

  const cards = [
    {
      id: '33333333-3333-3333-3333-333333333333',
      uid: 'E2E-CARD-001',
      ownerId: REGULAR_USER.id,
      ownerName: REGULAR_USER.fullName,
      status: 'ENABLED',
      effectiveStatus: 'ACTIVE',
      expiresAt: '2027-01-01T00:00:00Z',
      hasOpenSession: true,
      createdAt: NOW
    }
  ]

  const users = [
    {
      id: REGULAR_USER.id,
      username: REGULAR_USER.username,
      fullName: REGULAR_USER.fullName,
      role: 'USER',
      status: 'ACTIVE',
      phone: '0900000001',
      createdAt: NOW
    }
  ]

  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const path = url.pathname

    if (disconnected && path !== '/api/v1/auth/logout') {
      sendJson(res, 503, { code: 'SERVICE_UNAVAILABLE', message: 'Backend offline (mock)' })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/auth/csrf') {
      res.setHeader('Set-Cookie', 'JSESSIONID=mock-session; Path=/; HttpOnly')
      sendJson(res, 200, { token: randomUUID(), headerName: 'X-CSRF-TOKEN' })
      return
    }

    if (req.method === 'POST' && path === '/api/v1/auth/login') {
      const body = await readBody(req)
      if (body.username === ADMIN_USER.username) {
        currentUser = ADMIN_USER
        sendJson(res, 200, ADMIN_USER)
        return
      }
      if (body.username === REGULAR_USER.username) {
        currentUser = REGULAR_USER
        sendJson(res, 200, REGULAR_USER)
        return
      }
      sendJson(res, 401, { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' })
      return
    }

    if (req.method === 'POST' && path === '/api/v1/auth/logout') {
      currentUser = null
      res.writeHead(204)
      res.end()
      return
    }

    if (!currentUser) {
      sendJson(res, 401, { code: 'AUTH_REQUIRED', message: 'Authentication required' })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/me') {
      sendJson(res, 200, currentUser)
      return
    }

    if (req.method === 'GET' && path === '/api/v1/parking/occupancy') {
      occupancyHits += 1
      const now = new Date().toISOString()
      const firstSlot = firstSlotOccupied ? 'OCCUPIED' : 'FREE'
      const freeSlots = firstSlotOccupied ? 1 : 2
      sendJson(res, 200, {
        capacity: 3,
        freeCount: freeSlots,
        occupiedCount: 3 - freeSlots,
        unknownCount: 0,
        openSessionCount: 1,
        admissionAvailable: freeSlots,
        stale: false,
        updatedAt: now,
        serverTime: now,
        slots: [
          { slotId: 'S1', state: firstSlot, reportedState: firstSlot, reportedAt: now },
          { slotId: 'S2', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: now },
          { slotId: 'S3', state: 'FREE', reportedState: 'FREE', reportedAt: now }
        ]
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/devices/summary') {
      const now = new Date().toISOString()
      sendJson(res, 200, {
        code: 'ESP32-01',
        status: 'ONLINE',
        lastSeenAt: now,
        serverTime: now
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/cards') {
      sendJson(res, 200, {
        items: cards,
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: cards.length
      })
      return
    }

    if (req.method === 'POST' && path === '/api/v1/admin/cards') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const body = await readBody(req)
      const created = {
        id: '44444444-4444-4444-4444-444444444444',
        uid: String(body.uid ?? 'NEW-CARD'),
        ownerId: String(body.ownerId ?? REGULAR_USER.id),
        ownerName: REGULAR_USER.fullName,
        status: 'ENABLED',
        effectiveStatus: 'ACTIVE',
        expiresAt: '2027-01-01T00:00:00Z',
        hasOpenSession: false,
        createdAt: new Date().toISOString()
      }
      cards.push(created)
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'PATCH' && path.startsWith('/api/v1/admin/cards/') && path.endsWith('/status')) {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const body = await readBody(req)
      const id = path.split('/')[5]
      const target = cards.find((c) => c.id === id) ?? cards[0]
      target.status = String(body.status ?? 'BLOCKED')
      target.effectiveStatus = target.status === 'BLOCKED' ? 'BLOCKED' : 'ACTIVE'
      sendJson(res, 200, target)
      return
    }

    if (req.method === 'GET' && path === '/api/v1/parking/sessions') {
      sendJson(res, 200, {
        items: [
          {
            id: '55555555-5555-5555-5555-555555555555',
            cardId: cards[0].id,
            cardUid: cards[0].uid,
            ownerId: REGULAR_USER.id,
            ownerName: REGULAR_USER.fullName,
            status: sessionClosed ? 'CLOSED' : 'OPEN',
            entryAt: NOW,
            exitAt: sessionClosed ? '2026-12-06T10:05:00Z' : null,
            closureType: sessionClosed ? 'SCAN' : null
          }
        ],
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/access-events') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      sendJson(res, 200, {
        items: [
          {
            id: '66666666-6666-6666-6666-666666666666',
            eventId: 'evt-e2e-1',
            deviceCode: 'ESP32-01',
            cardUid: 'E2E-CARD-001',
            gate: 'IN',
            decision: 'ALLOW',
            reason: 'VALID_CARD',
            sessionId: '55555555-5555-5555-5555-555555555555',
            receivedAt: NOW
          }
        ],
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/users') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      sendJson(res, 200, {
        items: users,
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: users.length
      })
      return
    }

    if (req.method === 'POST' && path === '/api/v1/admin/users') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const body = await readBody(req)
      const created = {
        id: '77777777-7777-7777-7777-777777777777',
        username: String(body.username ?? 'newuser'),
        fullName: String(body.fullName ?? 'New User'),
        role: 'USER',
        status: 'ACTIVE',
        phone: (body.phone as string | null) ?? null,
        createdAt: new Date().toISOString()
      }
      users.push(created)
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/devices') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const now = new Date().toISOString()
      sendJson(res, 200, [
        {
          code: 'ESP32-01',
          status: 'ONLINE',
          lastSeenAt: now,
          serverTime: now,
          firmwareVersion: '1.0.0',
          currentBootId: 'boot-1',
          uptimeMs: 120_000
        }
      ])
      return
    }

    if (req.method === 'GET' && path === '/api/v1/renewal-orders') {
      sendJson(res, 200, {
        items: [
          {
            id: '88888888-8888-8888-8888-888888888888',
            cardId: cards[0].id,
            packageCode: 'MONTH',
            durationDays: 30,
            amountVnd: 100_000,
            currency: 'VND',
            paymentMode: 'mock',
            status: 'PAID',
            createdAt: NOW,
            expiresAt: '2027-01-01T00:00:00Z',
            serverTime: NOW,
            qrPayload: null,
            checkoutUrl: null,
            paidAt: NOW,
            renewalAppliedAt: NOW,
            oldExpiresAt: NOW,
            newExpiresAt: '2027-01-01T00:00:00Z'
          }
        ],
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/payment-receipts') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      sendJson(res, 200, { items: [], page: 0, size: 20, totalPages: 0, totalElements: 0 })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/audit-logs') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      sendJson(res, 200, {
        items: [
          {
            id: '99999999-9999-9999-9999-999999999999',
            actorType: 'ADMIN',
            actorId: ADMIN_USER.id,
            action: 'CARD_STATUS_CHANGED',
            entityType: 'CARD',
            entityId: cards[0].id,
            reason: 'E2E Audit',
            beforeJson: '{"secret":"should-be-redacted"}',
            afterJson: '{"secret":"should-be-redacted"}',
            createdAt: NOW
          }
        ],
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1
      })
      return
    }

    sendJson(res, 404, { code: 'NOT_FOUND', message: `Unhandled route: ${path}` })
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  const address = server.address()
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind mock backend server')
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    get occupancyHits() {
      return occupancyHits
    },
    setDisconnected: (value: boolean) => {
      disconnected = value
    },
    setFirstSlotOccupied: (value: boolean) => {
      firstSlotOccupied = value
    },
    closeParkingSession: () => {
      sessionClosed = true
    },
    resetHits: () => {
      occupancyHits = 0
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()))
      })
  }
}
