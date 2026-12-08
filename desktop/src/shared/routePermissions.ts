const adminPaths = new Set(['/users', '/devices', '/logs'])

export function canAccessRoute(path: string, role: 'USER' | 'ADMIN'): boolean {
  return !adminPaths.has(path) || role === 'ADMIN'
}
