import type { Session } from 'electron'
import { z } from 'zod'

const envelope = z.discriminatedUnion('eventType', [
  z.strictObject({ eventType: z.literal('heartbeat'), schemaVersion: z.literal(1) }),
  z.strictObject({
    eventType: z.literal('parking.slot.updated'),
    schemaVersion: z.literal(1),
    eventId: z.uuid(),
    occurredAt: z.iso.datetime(),
    sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
  }),
  z.strictObject({
    eventType: z.literal('operations.changed'), schemaVersion: z.literal(1),
    eventId: z.uuid(), occurredAt: z.iso.datetime(),
    sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    changes: z.array(z.string().max(48)).max(16)
  })
])

// Electron's Node runtime accepts the undici handshake options. Cookies stay in Main.
const Socket = WebSocket as unknown as new (
  url: URL,
  options: { headers: { Cookie: string } }
) => WebSocket

export function connectParkingRealtime(
  origin: string,
  partition: Session,
  notify: (message: 'connected' | 'disconnected' | 'invalidate') => void,
  operations = false
): () => void {
  const url = new URL(operations ? '/api/v1/realtime/operations' : '/api/v1/realtime/parking', origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  let stopped = false
  let socket: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let watchdog: ReturnType<typeof setTimeout> | undefined
  let failures = 0

  function retryLater(): void {
    if (stopped) return
    const delay = Math.min(30_000, 1000 * 2 ** Math.min(failures++, 5) + Math.random() * 500)
    retry = setTimeout(() => void connect(), delay)
  }

  async function connect(): Promise<void> {
    try {
      const [cookie] = await partition.cookies.get({ url: origin, name: 'JSESSIONID' })
      if (stopped || !cookie || !/^[a-zA-Z0-9._-]{1,256}$/.test(cookie.value)) return
      const current = new Socket(url, { headers: { Cookie: `JSESSIONID=${cookie.value}` } })
      socket = current
      let sequence = 0
      let announced = false
      const armWatchdog = (timeout: number): void => {
        clearTimeout(watchdog)
        watchdog = setTimeout(() => current.close(), timeout)
      }
      armWatchdog(8000)
      current.onopen = () => {
        if (!stopped && socket === current) armWatchdog(22_000)
      }
      current.onmessage = ({ data }) => {
        if (stopped || socket !== current || typeof data !== 'string' || data.length > 1024) return
        let value: unknown
        try {
          value = JSON.parse(data)
        } catch {
          return
        }
        const result = envelope.safeParse(value)
        if (!result.success) return
        const type = result.data.eventType
        if (type !== 'heartbeat' && (type === 'operations.changed') !== operations) return
        armWatchdog(22_000)
        if (!announced) {
          announced = true
          failures = 0
          notify('connected')
          if (result.data.eventType === 'heartbeat') notify('invalidate')
        }
        if (result.data.eventType === 'heartbeat' || result.data.sequence <= sequence) return
        sequence = result.data.sequence
        if (result.data.eventType === 'operations.changed' && !result.data.changes.some((change) =>
          /^(booking\.|payment\.|parking\.session\.)/.test(change))) return
        notify('invalidate')
      }
      current.onclose = ({ code }) => {
        if (socket !== current || stopped) return
        clearTimeout(watchdog)
        socket = undefined
        notify('disconnected')
        if (code !== 1008) retryLater()
      }
    } catch {
      retryLater()
    }
  }

  void connect()
  return () => {
    stopped = true
    clearTimeout(retry)
    clearTimeout(watchdog)
    socket?.close()
    socket = undefined
    notify('disconnected')
  }
}
