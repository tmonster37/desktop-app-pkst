import {
  appendFileSync,
  existsSync,
  mkdirSync,
  renameSync,
  statSync,
  unlinkSync
} from 'node:fs'
import { dirname } from 'node:path'

export type LogLevel = 'INFO' | 'WARN' | 'ERROR'

const MAX_LOG_BYTES = 1024 * 1024
const MAX_ROTATIONS = 3

const SENSITIVE_PATTERN =
  /\b(password|initialPassword|pass|token|accessToken|refreshToken|secret|deviceKey|cookie|authorization|x-csrf-token)\b\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi

export function redactLogText(input: string): string {
  return input
    .replace(SENSITIVE_PATTERN, '$1=[REDACTED]')
    .replace(/JSESSIONID=[^;\s]+/gi, 'JSESSIONID=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
}

export function formatLogLine(level: LogLevel, scope: string, message: string): string {
  const safeScope = redactLogText(scope).slice(0, 64)
  const safeMessage = redactLogText(message).replace(/[\r\n]+/g, ' ').slice(0, 2000)
  return `${new Date().toISOString()} [${level}] [${safeScope}] ${safeMessage}\n`
}

export class ApplicationLogger {
  private readonly filePath: string
  private readonly maxBytes: number

  constructor(filePath: string, maxBytes = MAX_LOG_BYTES) {
    this.filePath = filePath
    this.maxBytes = maxBytes
  }

  private rotateIfNeeded(): void {
    try {
      if (!existsSync(this.filePath)) return
      const size = statSync(this.filePath).size
      if (size < this.maxBytes) return

      const oldest = `${this.filePath}.${MAX_ROTATIONS}`
      if (existsSync(oldest)) unlinkSync(oldest)

      for (let i = MAX_ROTATIONS - 1; i >= 1; i--) {
        const src = `${this.filePath}.${i}`
        const dest = `${this.filePath}.${i + 1}`
        if (existsSync(src)) renameSync(src, dest)
      }
      renameSync(this.filePath, `${this.filePath}.1`)
    } catch {
      // Ignore rotation failures so logging never crashes the app
    }
  }

  write(level: LogLevel, scope: string, message: string): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true })
      this.rotateIfNeeded()
      appendFileSync(this.filePath, formatLogLine(level, scope, message), 'utf8')
    } catch {
      // Ignore filesystem log errors
    }
  }

  info(scope: string, message: string): void {
    this.write('INFO', scope, message)
  }

  warn(scope: string, message: string): void {
    this.write('WARN', scope, message)
  }

  error(scope: string, message: string): void {
    this.write('ERROR', scope, message)
  }
}
