import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthStore } from '../../src/renderer/src/auth/authStore'
import { canAccessRoute, routes } from '../../src/renderer/src/routes/routeConfig'
import { LoginForm } from '../../src/renderer/src/auth/LoginForm'
import { AppRouter } from '../../src/renderer/src/routes/AppRouter'

function mockDesktopBridge(): void {
  Object.defineProperty(window, 'parkingDesktop', {
    configurable: true,
    value: {
      getAppVersion: vi.fn().mockResolvedValue('1.0.0'),
      backend: {
        getConfig: vi.fn().mockResolvedValue({
          state: 'configured',
          baseUrl: 'http://127.0.0.1:3000',
          timeoutMs: 5000
        }),
        read: vi.fn().mockResolvedValue({ ok: true, httpStatus: 200, data: {} }),
        cancel: vi.fn(),
        onRealtime: vi.fn().mockReturnValue(() => undefined)
      }
    }
  })
}

function createAuthStore(
  submitLogin = vi.fn().mockResolvedValue(undefined),
  status: AuthStore['session']['status'] = 'unauthenticated'
): AuthStore {
  return {
    session:
      status === 'authenticated'
        ? {
            status: 'authenticated',
            user: {
              id: '11111111-1111-1111-1111-111111111111',
              username: 'operator1',
              fullName: 'Nguyễn Thị Ánh',
              role: 'ADMIN',
              status: 'ACTIVE',
              phone: null,
              licensePlates: [],
              createdAt: '2026-12-01T00:00:00Z'
            }
          }
        : { status: status as 'unauthenticated' | 'initializing' | 'expired' | 'unavailable' },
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
    expect(canAccessRoute(routes.bookings.path, 'USER')).toBe(true)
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

  it('renders StartupScreen then standalone Landing Page at #/ and navigates cleanly to Login/Register and back', () => {
    mockDesktopBridge()
    window.location.hash = '#/'
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={createAuthStore(vi.fn(), 'initializing')}>
          <AppRouter theme={{ theme: 'light', setTheme: vi.fn() }} />
        </AuthContext.Provider>
      </QueryClientProvider>
    )
    expect(screen.getByText(/Đang kiểm tra phiên đăng nhập/i)).toBeInTheDocument()

    rerender(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={createAuthStore(vi.fn(), 'unauthenticated')}>
          <AppRouter theme={{ theme: 'light', setTheme: vi.fn() }} />
        </AuthContext.Provider>
      </QueryClientProvider>
    )
    expect(screen.getByRole('heading', { name: /Quản lý bãi đỗ xe/i })).toBeInTheDocument()
    expect(screen.getByText('thông minh')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tạo tài khoản' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/Tên đăng nhập/i)).not.toBeInTheDocument()

    // Navigate to Login via primary CTA and back to Landing
    const loginButtons = screen.getAllByRole('button', { name: 'Đăng nhập' })
    fireEvent.click(loginButtons[loginButtons.length - 1])
    expect(screen.getByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Tên đăng nhập/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Quay lại' }))
    expect(screen.getByRole('heading', { name: /Quản lý bãi đỗ xe/i })).toBeInTheDocument()

    // Navigate to Register and back to Landing
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
    expect(screen.getByRole('heading', { name: 'Đăng ký tài khoản' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Quay lại' }))
    expect(screen.getByRole('heading', { name: /Quản lý bãi đỗ xe/i })).toBeInTheDocument()
  })

  it('shows Landing Page when backend is unavailable, redirects expired protected route to Login, and signed-out protected route to Landing', () => {
    mockDesktopBridge()
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    window.location.hash = '#/'
    const first = render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={createAuthStore(vi.fn(), 'unavailable')}>
          <AppRouter theme={{ theme: 'light', setTheme: vi.fn() }} />
        </AuthContext.Provider>
      </QueryClientProvider>
    )
    expect(screen.getByRole('heading', { name: /Quản lý bãi đỗ xe/i })).toBeInTheDocument()
    first.unmount()

    window.location.hash = '#/parking'
    const second = render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={createAuthStore(vi.fn(), 'unauthenticated')}>
          <AppRouter theme={{ theme: 'light', setTheme: vi.fn() }} />
        </AuthContext.Provider>
      </QueryClientProvider>
    )
    expect(window.location.hash).toBe('#/')
    expect(screen.getByRole('heading', { name: /Quản lý bãi đỗ xe/i })).toBeInTheDocument()
    second.unmount()

    window.location.hash = '#/parking'
    render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={createAuthStore(vi.fn(), 'expired')}>
          <AppRouter theme={{ theme: 'light', setTheme: vi.fn() }} />
        </AuthContext.Provider>
      </QueryClientProvider>
    )
    expect(window.location.hash).toBe('#/login')
  })

  it('redirects straight to Dashboard when session is already authenticated at #/', () => {
    mockDesktopBridge()
    const originalScrollTo = Element.prototype.scrollTo
    Element.prototype.scrollTo = vi.fn()
    try {
      window.location.hash = '#/'
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      render(
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider value={createAuthStore(vi.fn(), 'authenticated')}>
            <AppRouter theme={{ theme: 'light', setTheme: vi.fn() }} />
          </AuthContext.Provider>
        </QueryClientProvider>
      )
      expect(window.location.hash).toBe('#/dashboard')
      expect(screen.queryByRole('heading', { name: /Quản lý bãi đỗ xe/i })).not.toBeInTheDocument()
    } finally {
      Element.prototype.scrollTo = originalScrollTo
    }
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
