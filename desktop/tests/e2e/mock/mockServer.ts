import { randomUUID } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'

export interface MockServerController {
  baseUrl: string
  occupancyHits: number
  setDisconnected: (value: boolean) => void
  setFirstSlotOccupied: (value: boolean) => void
  setDeviceOffline: (value: boolean) => void
  setFailNextUserUpdate: (value: boolean) => void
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
  licensePlates: [] as string[],
  createdAt: NOW
}

const REGULAR_USER = {
  id: '22222222-2222-2222-2222-222222222222',
  username: 'e2e_user',
  fullName: 'E2E User',
  role: 'USER',
  status: 'ACTIVE',
  phone: null,
  licensePlates: ['30A-123.45'],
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
  let deviceOffline = false
  let failNextUserUpdate = false
  let occupancyHits = 0
  let sessionClosed = false
  let sessionStatus: 'OPEN' | 'CLOSED' | 'VOIDED' = 'OPEN'
  let sessionClosure: 'SCAN' | 'ADMIN' | null = null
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
      role: 'USER' as const,
      status: 'ACTIVE' as 'ACTIVE' | 'DISABLED',
      phone: '0900000001' as string | null,
      licensePlates: ['30A-123.45'] as string[],
      createdAt: NOW
    }
  ]

  const cardRequests: Array<Record<string, unknown>> = []

  const bookings: Array<{
    id: string
    ownerId: string
    slotId: string
    vehicleType: string
    startAt: string
    endAt: string
    expiresAt: string
    status: string
  }> = []

  const orders: Array<Record<string, unknown>> = [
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
        code: deviceOffline ? 'ESP32-02' : 'ESP32-01',
        status: deviceOffline ? 'OFFLINE' : 'ONLINE',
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

    if (req.method === 'GET' && path === '/api/v1/renewal-packages') {
      sendJson(res, 200, [
        {
          id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          code: 'MONTH',
          name: 'Gói tháng 30 ngày',
          durationDays: 30,
          priceVnd: 100_000,
          currency: 'VND'
        }
      ])
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/cards/') && path.endsWith('/renewal-orders')) {
      const cardId = path.split('/')[4]
      const body = await readBody(req)
      const now = new Date().toISOString()
      const created = {
        id: randomUUID(),
        cardId,
        packageCode: 'MONTH',
        durationDays: 30,
        amountVnd: 100_000,
        currency: 'VND',
        paymentMode: 'mock',
        status: 'PENDING',
        createdAt: now,
        expiresAt: '2027-01-01T00:00:00Z',
        serverTime: now,
        qrPayload: `MOCK-QR-${String(body.packageId ?? '').slice(0, 6)}`,
        checkoutUrl: null,
        paidAt: null,
        renewalAppliedAt: null,
        oldExpiresAt: '2027-01-01T00:00:00Z',
        newExpiresAt: null
      }
      orders.unshift(created)
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/renewal-orders/') && path.endsWith('/simulate-payment')) {
      const id = path.split('/')[4]
      const target = orders.find((o) => o.id === id)
      if (!target) {
        sendJson(res, 404, { code: 'NOT_FOUND', message: 'Order not found' })
        return
      }
      target.status = 'PAID'
      target.paidAt = new Date().toISOString()
      sendJson(res, 200, target)
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/renewal-orders/') && path.endsWith('/reconcile')) {
      const id = path.split('/')[4]
      const target = orders.find((o) => o.id === id)
      if (!target) {
        sendJson(res, 404, { code: 'NOT_FOUND', message: 'Order not found' })
        return
      }
      sendJson(res, 200, target)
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
      const effectiveStatus = sessionClosed ? 'CLOSED' : sessionStatus
      sendJson(res, 200, {
        items: [
          {
            id: '55555555-5555-5555-5555-555555555555',
            cardId: cards[0].id,
            cardUid: cards[0].uid,
            ownerId: REGULAR_USER.id,
            ownerName: REGULAR_USER.fullName,
            status: effectiveStatus,
            entryAt: NOW,
            exitAt: effectiveStatus === 'OPEN' ? null : '2026-12-06T10:05:00Z',
            closureType: sessionClosed ? 'SCAN' : sessionClosure
          }
        ],
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: 1
      })
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/admin/parking/sessions/') && path.endsWith('/corrections')) {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const body = await readBody(req)
      const reason = String(body.reason ?? '').trim()
      if (reason.length < 10) {
        sendJson(res, 400, { code: 'INVALID_REQUEST', message: 'Reason too short' })
        return
      }
      const action = String(body.action ?? 'CLOSE')
      sessionStatus = action === 'VOID_ENTRY' ? 'VOIDED' : action === 'REOPEN' ? 'OPEN' : 'CLOSED'
      sessionClosure = sessionStatus === 'OPEN' ? null : 'ADMIN'
      sendJson(res, 200, {
        id: '55555555-5555-5555-5555-555555555555',
        cardId: cards[0].id,
        cardUid: cards[0].uid,
        ownerId: REGULAR_USER.id,
        ownerName: REGULAR_USER.fullName,
        status: sessionStatus,
        entryAt: NOW,
        exitAt: sessionStatus === 'OPEN' ? null : '2026-12-06T10:05:00Z',
        closureType: sessionClosure
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/access-events') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const dec = url.searchParams.get('decision') ?? ''
      const allScans = [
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
        },
        {
          id: '66666666-6666-6666-6666-666666666667',
          eventId: 'evt-e2e-deny-2',
          deviceCode: 'ESP32-01',
          cardUid: 'DENY-CARD-02',
          gate: 'IN',
          decision: 'DENY',
          reason: 'CARD_EXPIRED',
          sessionId: null,
          receivedAt: NOW
        }
      ]
      const items = allScans.filter((s) => !dec || s.decision === dec)
      sendJson(res, 200, {
        items,
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: items.length
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/users') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const plateFilter = (url.searchParams.get('licensePlate') ?? '').trim().toLowerCase()
      const filtered = plateFilter
        ? users.filter((u) => u.licensePlates.some((p) => p.toLowerCase().includes(plateFilter)))
        : users
      sendJson(res, 200, {
        items: filtered,
        page: 0,
        size: 20,
        totalPages: filtered.length ? 1 : 0,
        totalElements: filtered.length
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/me/license-plates') {
      const q = (url.searchParams.get('search') ?? '').trim().toLowerCase()
      const mine = users.find((u) => u.id === currentUser?.id)?.licensePlates ?? []
      const matched = mine
        .filter((p) => !q || p.toLowerCase().includes(q))
        .map((plateNumber, i) => ({
          id: `aa000000-0000-0000-0000-00000000000${i + 1}`,
          plateNumber,
          createdAt: NOW
        }))
      sendJson(res, 200, { items: matched, totalElements: matched.length })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/card-requests') {
      sendJson(res, 200, { items: cardRequests, totalElements: cardRequests.length })
      return
    }

    if (req.method === 'POST' && path === '/api/v1/card-requests') {
      const body = await readBody(req)
      const plates = Array.isArray(body.licensePlates) ? body.licensePlates.map(String) : []
      if (plates.length < 1) {
        sendJson(res, 400, { code: 'BAD_REQUEST', message: 'Cần ít nhất 1 biển số xe' })
        return
      }
      const created = {
        id: randomUUID(),
        userId: currentUser.id,
        packageId: String(body.packageId ?? '00000000-0000-0000-0000-000000000030'),
        packageCode: 'D30',
        amountVnd: 30_000,
        currency: 'VND',
        paymentMode: 'mock',
        licensePlates: plates,
        status: 'PENDING',
        qrPayload: `CARD_REQUEST:${randomUUID()}`,
        expiresAt: new Date(Date.now() + 900_000).toISOString(),
        paidAt: null,
        createdAt: new Date().toISOString(),
        message: null
      }
      cardRequests.unshift(created)
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/card-requests/') && path.endsWith('/pay')) {
      const id = path.split('/')[4]
      const body = await readBody(req)
      const target = cardRequests.find((r) => r.id === id)
      if (!target) {
        sendJson(res, 404, { code: 'NOT_FOUND', message: 'Not found' })
        return
      }
      if (body.scenario === 'SUCCESS') {
        target.status = 'PAID'
        target.paidAt = new Date().toISOString()
        target.qrPayload = null
        target.message = 'Yêu cầu cấp thẻ thành công. Cảm ơn quý khách!'
      } else {
        target.status = 'FAILED'
      }
      sendJson(res, 200, target)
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
        role: 'USER' as const,
        status: 'ACTIVE' as const,
        phone: (body.phone as string | null) ?? null,
        licensePlates: Array.isArray(body.licensePlates) ? body.licensePlates.map(String) : [],
        createdAt: new Date().toISOString()
      }
      users.push(created)
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'PATCH' && path.startsWith('/api/v1/admin/users/')) {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      if (failNextUserUpdate) {
        failNextUserUpdate = false
        sendJson(res, 500, { code: 'INTERNAL_ERROR', message: 'Simulated save failure' })
        return
      }
      const id = path.split('/')[5]
      const body = await readBody(req)
      const target = users.find((u) => u.id === id)
      if (!target) {
        sendJson(res, 404, { code: 'NOT_FOUND', message: 'User not found' })
        return
      }
      if (typeof body.fullName === 'string') target.fullName = body.fullName
      if (body.phone === null || typeof body.phone === 'string') target.phone = body.phone
      if (body.status === 'ACTIVE' || body.status === 'DISABLED') target.status = body.status
      if (Array.isArray(body.licensePlates)) target.licensePlates = body.licensePlates.map(String)
      sendJson(res, 200, target)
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
        },
        {
          code: 'ESP32-02',
          status: 'OFFLINE',
          lastSeenAt: NOW,
          serverTime: now,
          firmwareVersion: '1.0.0',
          currentBootId: 'boot-2',
          uptimeMs: 45_000
        }
      ])
      return
    }

    if (req.method === 'GET' && path === '/api/v1/renewal-orders') {
      sendJson(res, 200, {
        items: orders,
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: orders.length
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

    if (req.method === 'GET' && path === '/api/v1/parking/availability') {
      sendJson(res, 200, [
        { id: 'c0000000-0000-0000-0000-000000000001', code: 'S1', available: true },
        { id: 'c0000000-0000-0000-0000-000000000002', code: 'S2', available: false },
        { id: 'c0000000-0000-0000-0000-000000000003', code: 'S3', available: true }
      ])
      return
    }

    if (req.method === 'GET' && path === '/api/v1/bookings/me') {
      sendJson(res, 200, {
        items: bookings,
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: bookings.length
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/bookings') {
      sendJson(res, 200, {
        items: bookings,
        page: 0,
        size: 20,
        totalPages: 1,
        totalElements: bookings.length
      })
      return
    }

    if (req.method === 'POST' && path === '/api/v1/bookings') {
      const body = await readBody(req)
      const created = {
        id: randomUUID(),
        ownerId: currentUser.id,
        slotId: String(body.slotId ?? 'S1'),
        vehicleType: String(body.vehicleType ?? 'CAR'),
        startAt: String(body.startAt ?? NOW),
        endAt: String(body.endAt ?? NOW),
        expiresAt: String(body.startAt ?? NOW),
        status: 'PENDING'
      }
      bookings.unshift(created)
      sendJson(res, 201, created)
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/bookings/') && path.endsWith('/confirm')) {
      const id = path.split('/')[4]
      const target = bookings.find((b) => b.id === id)
      if (!target) {
        sendJson(res, 404, { code: 'NOT_FOUND', message: 'Booking not found' })
        return
      }
      target.status = 'CONFIRMED'
      sendJson(res, 200, target)
      return
    }

    if (req.method === 'POST' && path.startsWith('/api/v1/bookings/') && path.endsWith('/cancel')) {
      const id = path.split('/')[4]
      const target = bookings.find((b) => b.id === id)
      if (!target) {
        sendJson(res, 404, { code: 'NOT_FOUND', message: 'Booking not found' })
        return
      }
      target.status = 'CANCELLED'
      sendJson(res, 200, target)
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/parking/tariffs') {
      if (currentUser.role !== 'ADMIN') {
        sendJson(res, 403, { code: 'FORBIDDEN', message: 'Admin only' })
        return
      }
      const lotId = 'b0000000-0000-0000-0000-000000000001'
      sendJson(res, 200, {
        lotId,
        lotCode: 'MAIN',
        items: [
          {
            id: 'b0000000-0000-0000-0000-000000000011',
            lotId,
            vehicleType: 'CAR',
            effectiveAt: NOW,
            rateVnd: 10_000,
            unitMinutes: 60,
            graceMinutes: 15,
            capVnd: 100_000
          },
          {
            id: 'b0000000-0000-0000-0000-000000000012',
            lotId,
            vehicleType: 'MOTORCYCLE',
            effectiveAt: NOW,
            rateVnd: 5_000,
            unitMinutes: 60,
            graceMinutes: 15,
            capVnd: 30_000
          }
        ]
      })
      return
    }

    if (req.method === 'GET' && path === '/api/v1/admin/reports/parking') {
      sendJson(res, 200, {
        days: [{ date: NOW.slice(0, 10), entries: 1, exits: 0, cashRevenueVnd: '0' }]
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
    setDeviceOffline: (value: boolean) => {
      deviceOffline = value
    },
    setFailNextUserUpdate: (value: boolean) => {
      failNextUserUpdate = value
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
