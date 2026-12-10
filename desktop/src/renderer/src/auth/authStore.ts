import { createContext, useContext } from 'react'
import type { ApiErrorInfo } from '../../../shared/apiTypes'
import type { AuthenticatedUser, LoginRequest } from '../../../shared/authContract'

export type SessionState =
  | { status: 'initializing' | 'unauthenticated' | 'authenticating' | 'expired' | 'unavailable' }
  | { status: 'authenticated'; user: AuthenticatedUser }
  | { status: 'error'; error: ApiErrorInfo }

type AuthStore = {
  session: SessionState
  submitLogin(credentials: LoginRequest): boolean
  updateUser(user: AuthenticatedUser): void
  logout(): Promise<void>
}

export const AuthContext = createContext<AuthStore | null>(null)

export function useAuth(): AuthStore {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider is required')
  return auth
}
