import { z } from 'zod'

const id = z.guid()
const instant = z.iso.datetime({ offset: true })
const count = z.number().int().nonnegative()
const text = z.string()
const slotState = z.enum(['FREE', 'OCCUPIED', 'UNKNOWN'])
const renewalPackage = z.object({
  id,
  code: text,
  name: text,
  durationDays: count,
  priceVnd: count,
  currency: z.literal('VND')
})

const user = z.object({
  id,
  username: text,
  fullName: text,
  phone: text.nullable(),
  role: z.enum(['USER', 'ADMIN']),
  status: z.enum(['ACTIVE', 'DISABLED']),
  licensePlates: z.array(text).default([]),
  createdAt: instant
})

export const licensePlateItemSchema = z.object({
  id,
  plateNumber: text,
  createdAt: instant
})
export const licensePlateListSchema = z.object({
  items: z.array(licensePlateItemSchema),
  totalElements: count,
  totalCount: count.optional(),
  hasActiveCard: z.boolean().optional()
})
export type LicensePlateItem = z.infer<typeof licensePlateItemSchema>
export type LicensePlateList = z.infer<typeof licensePlateListSchema>

export const cardRequestSchema = z.object({
  id,
  userId: id,
  username: text.nullish(),
  userFullName: text.nullish(),
  packageId: id,
  packageCode: text,
  amountVnd: count,
  currency: z.literal('VND'),
  paymentMode: z.enum(['mock', 'payos']),
  providerOrderCode: z.number().int().nullable().optional(),
  licensePlates: z.array(text),
  status: z.enum(['PENDING', 'PAID', 'FULFILLED', 'FAILED', 'CANCELLED']),
  qrPayload: text.nullable(),
  checkoutUrl: text.nullable().optional(),
  expiresAt: instant,
  paidAt: instant.nullable(),
  assignedCardId: id.nullish(),
  assignedCardUid: text.nullish(),
  fulfilledAt: instant.nullish(),
  createdAt: instant,
  message: text.nullable().optional()
})
export const cardRequestListSchema = z.object({
  items: z.array(cardRequestSchema),
  totalElements: count
})
export type CardRequestItem = z.infer<typeof cardRequestSchema>
export type CardRequestList = z.infer<typeof cardRequestListSchema>
const card = z.object({
  id,
  uid: text,
  ownerId: id,
  ownerName: text,
  status: z.enum(['ENABLED', 'BLOCKED']),
  effectiveStatus: z.enum(['BLOCKED', 'NOT_ACTIVATED', 'EXPIRED', 'ACTIVE']),
  expiresAt: instant.nullable(),
  hasOpenSession: z.boolean(),
  createdAt: instant
})
const occupancy = z.object({
  capacity: count,
  occupiedCount: count,
  freeCount: count,
  suggestedSlot: z.string().regex(/^S[1-9]\d*$/).nullish(),
  unknownCount: count,
  openSessionCount: count,
  admissionAvailable: count.nullable(),
  stale: z.boolean(),
  updatedAt: instant.nullable(),
  serverTime: instant,
  slots: z.array(
    z.object({
      slotId: text,
      state: slotState,
      reportedState: slotState,
      reportedAt: instant.nullable()
    })
  )
})
const parkingSession = z.object({
  id,
  cardId: id,
  cardUid: text,
  ownerId: id,
  ownerName: text,
  status: z.enum(['OPEN', 'CLOSED', 'VOIDED']),
  entryAt: instant,
  exitAt: instant.nullable(),
  entryPlate: text.nullish(),
  exitPlate: text.nullish(),
  bookingId: id.nullish(),
  slotCode: text.nullish(),
  closureType: z.enum(['SCAN', 'ADMIN']).nullable()
})
const device = z.object({
  code: text,
  status: z.enum(['NEVER_SEEN', 'OFFLINE', 'ONLINE']),
  lastSeenAt: instant.nullable(),
  serverTime: instant
})
const transaction = z.object({
  id,
  cardId: id,
  packageCode: text,
  durationDays: count,
  amountVnd: count,
  currency: z.literal('VND'),
  paymentMode: z.enum(['mock', 'payos']),
  status: z.enum(['CREATING', 'PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REVIEW']),
  createdAt: instant,
  expiresAt: instant,
  serverTime: instant,
  qrPayload: text.nullable(),
  checkoutUrl: text.nullable(),
  paidAt: instant.nullable(),
  renewalAppliedAt: instant.nullable(),
  oldExpiresAt: instant.nullable(),
  newExpiresAt: instant.nullable()
})
const scanLog = z.object({
  id,
  eventId: text,
  deviceCode: text,
  gate: z.enum(['IN', 'OUT']),
  cardUid: text,
  decision: z.enum(['ALLOW', 'DENY']),
  reason: text,
  observedPlate: text.nullish(),
  sessionId: id.nullable(),
  receivedAt: instant
})
const auditLog = z.object({
  id,
  actorType: text,
  actorId: id.nullable(),
  action: text,
  entityType: text,
  entityId: id.nullable(),
  beforeJson: text.nullable(),
  afterJson: text.nullable(),
  reason: text.nullable(),
  createdAt: instant
})
const receipt = z.object({
  id,
  provider: text,
  transactionRef: text.nullable(),
  orderId: id.nullable(),
  providerOrderCode: z.number().int().nullable(),
  amountVnd: z.number().int().nullable(),
  currency: text.nullable(),
  paidAt: instant.nullable(),
  processingStatus: z.enum([
    'RECEIVED',
    'APPLIED',
    'DUPLICATE',
    'REVIEW',
    'UNMATCHED',
    'EXCESS_PAYMENT_REVIEW'
  ]),
  receivedAt: instant
})

type PageSchema<T extends z.ZodType> = z.ZodObject<{
  items: z.ZodArray<T>
  page: typeof count
  size: typeof count
  totalElements: typeof count
  totalPages: typeof count
}>

function page<T extends z.ZodType>(item: T): PageSchema<T> {
  return z.object({
    items: z.array(item),
    page: count,
    size: count,
    totalElements: count,
    totalPages: count
  })
}

export const csrfResponse = z.object({
  headerName: z.literal('X-CSRF-TOKEN'),
  token: z.uuid()
})

export const backendSchemas = {
  probe: csrfResponse.transform(() => null),
  currentUser: user,
  occupancy,
  parkingSessions: page(parkingSession),
  cards: page(card),
  activeCardCount: z.object({ totalElements: count }).transform((result) => result.totalElements),
  users: page(user),
  deviceSummary: device,
  devices: z.array(
    device.extend({
      firmwareVersion: text.nullable(),
      currentBootId: text.nullable(),
      uptimeMs: count.nullable()
    })
  ),
  transactions: page(transaction),
  renewalPackages: z.array(renewalPackage),
  scanLogs: page(scanLog),
  systemLogs: page(auditLog).transform((result) => ({
    ...result,
    items: result.items.map((item) => ({ ...item, beforeJson: null, afterJson: null }))
  })),
  paymentReceipts: page(receipt)
}
export type BackendData = {
  [K in keyof typeof backendSchemas]: z.infer<(typeof backendSchemas)[K]>
}
