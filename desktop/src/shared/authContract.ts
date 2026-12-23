import type { BackendData } from './apiContracts'

export type LoginRequest = { username: string; password: string }
export type RegisterRequest = {
  username: string
  password: string
  fullName: string
  phone: string
}
export type AuthenticatedUser = BackendData['currentUser']

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

export function isUsername(value: string): boolean {
  return /^[a-z0-9._-]{3,50}$/.test(value)
}

export function isPhone(value: string): boolean {
  const clean = value.trim()
  return clean.length >= 7 && clean.length <= 20 && /^[+0-9][0-9 .()-]{6,19}$/.test(clean)
}

export function normalizeLicensePlate(value: string): string {
  return value.trim().toUpperCase()
}

export function isLicensePlate(value: string): boolean {
  const clean = normalizeLicensePlate(value)
  return /^[0-9]{2}[A-Z]-[0-9]{3}\.[0-9]{2}$/.test(clean)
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
