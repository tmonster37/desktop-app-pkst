import { session, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { apiOperations, type ApiOperation } from '../../shared/apiTypes'
import { createBackend } from './backend'
import { createHttpClient } from './client'
import { readApiConfig } from './config'

function isOperation(value: unknown): value is ApiOperation {
  return apiOperations.some((operation) => value === operation)
}

function isRequestId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
}

export function attachBackendIpc(
  contents: WebContents,
  assertTrustedSender: (event: IpcMainEvent | IpcMainInvokeEvent) => void
): void {
  const config = readApiConfig(
    process.env.PARKING_API_BASE_URL ?? import.meta.env.MAIN_VITE_API_BASE_URL ?? '',
    process.env.PARKING_API_TIMEOUT ?? import.meta.env.MAIN_VITE_API_TIMEOUT ?? '',
    import.meta.env.DEV
  )
  const backendSession = session.fromPartition('parking-api')
  const read = createBackend(
    createHttpClient(config, (input, init) => backendSession.fetch(input, init))
  )
  const pending = new Map<string, AbortController>()

  contents.ipc.handle('backend:get-config', (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    return config
  })

  contents.ipc.handle('backend:read', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [operation, requestId] = args
    if (
      args.length !== 2 ||
      !isOperation(operation) ||
      !isRequestId(requestId) ||
      pending.has(requestId) ||
      pending.size >= 16
    )
      throw new Error('Invalid backend request')

    const controller = new AbortController()
    pending.set(requestId, controller)
    try {
      return await read(operation, controller.signal)
    } finally {
      pending.delete(requestId)
    }
  })

  contents.ipc.on('backend:cancel', (event, ...args: unknown[]) => {
    const [requestId] = args
    // A denied fire-and-forget event has no caller to receive an exception.
    try {
      assertTrustedSender(event)
    } catch {
      return
    }
    if (args.length === 1 && isRequestId(requestId)) pending.get(requestId)?.abort()
  })

  contents.once('destroyed', () => {
    for (const controller of pending.values()) controller.abort()
    pending.clear()
  })
}
