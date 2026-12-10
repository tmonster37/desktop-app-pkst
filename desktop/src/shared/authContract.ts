import type { BackendData } from './apiContracts'

export type LoginRequest = { username: string; password: string }
export type RegisterRequest = {
  username: string
  password: string
  fullName: string
  phone: string | null
}
export type AuthenticatedUser = BackendData['currentUser']

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

export function isUsername(value: string): boolean {
  return /^[a-z0-9._-]{3,50}$/.test(value)
}

export function isPasswordLength(value: string): boolean {
  const bytes = new TextEncoder().encode(value).length
  return bytes >= 10 && bytes <= 72
}

export function isLoopback(host: string): boolean {
  return host === 'localhost' || host === '[::1]' || /^127(?:\.\d{1,3}){3}$/.test(host)
}

export function canSendLogin(baseUrl: string): boolean {
  const { protocol, hostname } = new URL(baseUrl)
  return protocol === 'https:' || (protocol === 'http:' && isLoopback(hostname))
}
