import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { ApiConfig } from '../../shared/apiTypes'
import { readApiConfig } from './config'

const settings = z.object({ url: z.string().max(2048), timeoutMs: z.number().int() })

export function readServerSettings(
  path: string,
  overrides: { url?: string; timeout?: string },
  dev: boolean
): ApiConfig {
  let saved: z.infer<typeof settings> | undefined
  try {
    const parsed = settings.safeParse(JSON.parse(readFileSync(path, 'utf8')))
    if (parsed.success) saved = parsed.data
  } catch {
    // A missing or invalid local file leaves the connection unconfigured.
  }
  const config = readApiConfig(
    overrides.url ?? saved?.url ?? '',
    overrides.timeout ?? (saved ? String(saved.timeoutMs) : ''),
    dev
  )
  return overrides.url === undefined && overrides.timeout === undefined
    ? config
    : { ...config, managedByEnvironment: true }
}

export function writeServerSettings(path: string, url: string, timeout: string): boolean {
  const config = readApiConfig(url, timeout, false)
  if (config.state === 'invalid') return false

  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    writeFileSync(
      temporary,
      JSON.stringify({ url: config.baseUrl ?? '', timeoutMs: config.timeoutMs }),
      { flag: 'wx' }
    )
    renameSync(temporary, path)
    return true
  } finally {
    try {
      unlinkSync(temporary)
    } catch {
      // Successful replacement moves the temporary file to the final path.
    }
  }
}
