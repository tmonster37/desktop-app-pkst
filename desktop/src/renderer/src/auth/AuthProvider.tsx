import { useState, type ReactNode } from 'react'
import { AuthContext, type SessionState } from './authStore'
import { useLogin } from './useLogin'

export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [session, setSession] = useState<SessionState>({ status: 'unauthenticated' })
  const submitLogin = useLogin(session, setSession)
  return <AuthContext.Provider value={{ session, submitLogin }}>{children}</AuthContext.Provider>
}
