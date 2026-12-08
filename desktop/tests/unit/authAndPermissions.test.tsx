import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthStore } from '../../src/renderer/src/auth/authStore'
import { canAccessRoute, routes } from '../../src/renderer/src/routes/routeConfig'
import { LoginForm } from '../../src/renderer/src/auth/LoginForm'

function createAuthStore(submitLogin = vi.fn().mockResolvedValue(undefined)): AuthStore {
  return {
    session: { status: 'unauthenticated' },
    notice: null,
    submitLogin,
    logout: vi.fn().mockResolvedValue(undefined),
    expireSession: vi.fn(),
    clearNotice: vi.fn()
  }
}

describe('Authorization (RBAC) & LoginForm', () => {
  it('enforces ADMIN vs USER route permissions', () => {
    expect(canAccessRoute(routes.dashboard.path, 'USER')).toBe(true)
    expect(canAccessRoute(routes.parking.path, 'USER')).toBe(true)
    expect(canAccessRoute(routes.sessions.path, 'USER')).toBe(true)
    expect(canAccessRoute(routes.cards.path, 'USER')).toBe(true)
    expect(canAccessRoute(routes.transactions.path, 'USER')).toBe(true)
    expect(canAccessRoute(routes.reports.path, 'USER')).toBe(true)
    expect(canAccessRoute(routes.settings.path, 'USER')).toBe(true)

    expect(canAccessRoute(routes.users.path, 'USER')).toBe(false)
    expect(canAccessRoute(routes.devices.path, 'USER')).toBe(false)
    expect(canAccessRoute(routes.logs.path, 'USER')).toBe(false)

    expect(canAccessRoute(routes.users.path, 'ADMIN')).toBe(true)
    expect(canAccessRoute(routes.devices.path, 'ADMIN')).toBe(true)
    expect(canAccessRoute(routes.logs.path, 'ADMIN')).toBe(true)
  })

  it('validates empty fields before calling submitLogin on LoginForm', () => {
    const submitLogin = vi.fn().mockResolvedValue(undefined)
    render(
      <AuthContext.Provider value={createAuthStore(submitLogin)}>
        <LoginForm available={true} />
      </AuthContext.Provider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(submitLogin).not.toHaveBeenCalled()
    expect(screen.getByText(/Nhập tên đăng nhập/i)).toBeInTheDocument()
  })

  it('submits valid credentials cleanly via AuthContext', () => {
    const submitLogin = vi.fn().mockResolvedValue(undefined)
    render(
      <AuthContext.Provider value={createAuthStore(submitLogin)}>
        <LoginForm available={true} />
      </AuthContext.Provider>
    )

    fireEvent.change(screen.getByLabelText(/Tên đăng nhập/i), { target: { value: 'operator1' } })
    fireEvent.change(screen.getByLabelText(/^Mật khẩu/i), { target: { value: 'test-secret-123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(submitLogin).toHaveBeenCalledWith({
      username: 'operator1',
      password: 'test-secret-123'
    })
  })
})
