import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { CameraPreviewResult } from '../../shared/nativeTypes'

const TOKEN_RE = /^[a-f0-9]{64}$/
const MAX_IMAGE_DATA_URL_LEN = 512_000
const DEFAULT_PREVIEW_URL = 'http://127.0.0.1:18357/preview'

const boxSchema = z.object({
  x1: z.number().finite(),
  y1: z.number().finite(),
  x2: z.number().finite(),
  y2: z.number().finite(),
  confidence: z.number().min(0).max(1)
})

const previewResponseSchema = z.object({
  ok: z.literal(true),
  imageDataUrl: z
    .string()
    .max(MAX_IMAGE_DATA_URL_LEN)
    .refine((value) => value.startsWith('data:image/jpeg;base64,'))
    .nullable(),
  result: z.string().min(1).max(64),
  plate: z.string().min(1).max(16).nullable(),
  boxes: z.array(boxSchema).max(20),
  width: z.number().int().min(0).max(4096),
  height: z.number().int().min(0).max(4096),
  inferenceMs: z.number().int().min(0).max(60_000),
  capturedAt: z.string().min(1).max(64),
  busy: z.boolean()
})

export function resolvePreviewUrl(rawUrl?: string): string {
  const candidate = rawUrl?.trim()
  if (!candidate) return DEFAULT_PREVIEW_URL
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'http:') return DEFAULT_PREVIEW_URL
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
      return DEFAULT_PREVIEW_URL
    }
    const normalizedPath =
      parsed.pathname === '/scan' || parsed.pathname === '/' ? '/preview' : parsed.pathname
    return `http://${parsed.host}${normalizedPath}`
  } catch {
    return DEFAULT_PREVIEW_URL
  }
}

export function readLocalPlateToken(candidateEnvDirs: string[]): string | null {
  const fromEnv = process.env.PARKING_PLATE_TOKEN?.trim()
  if (fromEnv && TOKEN_RE.test(fromEnv)) return fromEnv
  for (const dir of candidateEnvDirs) {
    try {
      const envFile = join(dir, '.env')
      if (!existsSync(envFile)) continue
      const content = readFileSync(envFile, 'utf8')
      for (const line of content.split(/\r?\n/)) {
        const match = line.match(/^\s*PARKING_PLATE_TOKEN\s*=\s*(.+?)\s*$/)
        if (match && TOKEN_RE.test(match[1])) return match[1]
      }
    } catch {
      // Ignore unreadable candidate directories and continue searching.
    }
  }
  return null
}

export async function fetchCameraPreview(
  candidateEnvDirs: string[]
): Promise<CameraPreviewResult> {
  const token = readLocalPlateToken(candidateEnvDirs)
  if (!token) {
    return {
      ok: false,
      reason: 'not-configured',
      message: 'Chưa tìm thấy token Camera AI cục bộ (PARKING_PLATE_TOKEN).'
    }
  }
  const url = resolvePreviewUrl(process.env.PARKING_PLATE_URL)
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(2500)
    })
    if (response.status === 403 || response.status === 401) {
      return {
        ok: false,
        reason: 'unauthorized',
        message: 'Token Camera AI không khớp với worker đang chạy.'
      }
    }
    if (!response.ok) {
      return {
        ok: false,
        reason: 'invalid-response',
        message: `Worker Camera AI trả về mã lỗi HTTP ${response.status}.`
      }
    }
    const payload = await response.json()
    const parsed = previewResponseSchema.safeParse(payload)
    if (!parsed.success) {
      return {
        ok: false,
        reason: 'invalid-response',
        message: 'Dữ liệu xem trước từ worker Camera AI không hợp lệ.'
      }
    }
    return parsed.data
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return {
        ok: false,
        reason: 'timeout',
        message: 'Camera AI phản hồi chậm quá thời gian chờ.'
      }
    }
    return {
      ok: false,
      reason: 'offline',
      message: 'Không kết nối được worker Camera AI tại 127.0.0.1:18357.'
    }
  }
}
