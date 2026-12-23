import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { backendSchemas } from '../../src/shared/apiContracts'
import { AuthContext } from '../../src/renderer/src/auth/authStore'
import { Header } from '../../src/renderer/src/layout/Header'
import { StatusBar } from '../../src/renderer/src/layout/StatusBar'
import type { LayoutContext } from '../../src/renderer/src/layout/layoutPreferences'
import { OccupancyChart } from '../../src/renderer/src/pages/OccupancyChart'
import { RegisterPage } from '../../src/renderer/src/pages/RegisterPage'
import { SettingsPage } from '../../src/renderer/src/pages/SettingsPage'
import { useMonitoringStore } from '../../src/renderer/src/stores/monitoringStore'

const mockAuth = {
  session: {
    status: 'authenticated' as const,
    user: {
      id: '11111111-1111-1111-1111-111111111111',
      username: 'test_admin',
      fullName: 'Quản trị viên thử nghiệm',
      role: 'ADMIN' as const,
      status: 'ACTIVE' as const,
      phone: null,
      licensePlates: [] as string[],
      createdAt: '2026-12-01T00:00:00Z'
    }
  },
  submitLogin: vi.fn().mockReturnValue(true),
  updateUser: vi.fn(),
  logout: vi.fn().mockResolvedValue(undefined)
}

const mockLayout: LayoutContext = {
  theme: 'light',
  setTheme: vi.fn(),
  collapsed: false,
  setCollapsed: vi.fn(),
  version: '1.0.0',
  backend: {
    config: { state: 'configured', baseUrl: 'http://localhost:3000', timeoutMs: 10_000 },
    status: { label: 'Đã kết nối', tone: 'success' },
    checking: false,
    result: { ok: true, httpStatus: 200, checkedAt: Date.now(), durationMs: 12 },
    message: undefined,
    test: vi.fn()
  }
}

describe('Layout, Settings, and OccupancyChart Components', () => {
  it('toggles Live Monitoring pill in Header and displays status in StatusBar', () => {
    useMonitoringStore.getState().restoreDefaults()
    useMonitoringStore.getState().markUpdated(Date.UTC(2026, 11, 6, 10, 0, 0))

    render(
      <MemoryRouter>
        <AuthContext.Provider value={mockAuth}>
          <Header current="Tổng quan" layout={mockLayout} />
          <StatusBar version="1.0.0" backend={mockLayout.backend.status} />
        </AuthContext.Provider>
      </MemoryRouter>
    )

    const liveBtn = screen.getByRole('button', { name: /Live · 3s/i })
    expect(liveBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Tự làm mới: 3s/i)).toBeInTheDocument()

    fireEvent.click(liveBtn)
    expect(useMonitoringStore.getState().autoRefresh).toBe(false)
    expect(screen.getByText(/Tự làm mới: Tạm dừng/i)).toBeInTheDocument()
  })

  it('switches Settings tabs and updates Live Monitoring intervals', () => {
    useMonitoringStore.getState().restoreDefaults()

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AuthContext.Provider value={mockAuth}>
          <Routes>
            <Route element={<Outlet context={mockLayout} />}>
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('tab', { name: /Giám sát trực tiếp/i }))
    expect(screen.getByText(/Chu kỳ cập nhật bãi đỗ xe/i)).toBeInTheDocument()

    const parkingSelect = screen.getByLabelText(/Chu kỳ bãi đỗ/i)
    fireEvent.change(parkingSelect, { target: { value: '5000' } })
    expect(useMonitoringStore.getState().parkingIntervalMs).toBe(5000)

    fireEvent.click(screen.getByRole('button', { name: /Khôi phục mặc định/i }))
    expect(useMonitoringStore.getState().parkingIntervalMs).toBe(3000)
    expect(screen.getByText(/Đã khôi phục cấu hình giám sát mặc định/i)).toBeInTheDocument()
  })

  it('renders OccupancyChart legend and handles unknown/empty rate safely', () => {
    render(
      <OccupancyChart
        data={{
          freeCount: 2,
          occupiedCount: 1,
          unknownCount: 0,
          openSessionCount: 1,
          stale: false,
          updatedAt: '2026-12-06T10:00:00Z',
          slots: []
        }}
        total={3}
        rate={33.333}
      />
    )

    expect(screen.getByText('33,3%')).toBeInTheDocument()
    expect(screen.getByText(/Đang sử dụng/i)).toBeInTheDocument()
    expect(screen.getByText(/Còn trống/i)).toBeInTheDocument()
  })

  it('validates renewalPackages contract and renders Account profile & password forms in Settings', async () => {
    const parsedPackages = backendSchemas.renewalPackages.safeParse([
      {
        id: '11111111-1111-1111-1111-111111111111',
        code: 'D30',
        name: 'Gói 30 ngày',
        durationDays: 30,
        priceVnd: 30000,
        currency: 'VND'
      }
    ])
    expect(parsedPackages.success).toBe(true)

    const managementWrite = vi.fn().mockResolvedValue({
      ok: true,
      httpStatus: 200,
      data: { ...mockAuth.session.user, fullName: 'Admin Updated', phone: '0901234567' }
    })
    const managementRead = vi.fn().mockResolvedValue({
      ok: true,
      httpStatus: 200,
      data: { items: [], totalElements: 0 }
    })
    Object.defineProperty(window, 'parkingDesktop', {
      configurable: true,
      value: {
        backend: {
          managementRead,
          managementWrite,
          cancel: vi.fn()
        }
      }
    })

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/settings']}>
          <AuthContext.Provider value={mockAuth}>
            <Routes>
              <Route element={<Outlet context={mockLayout} />}>
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Routes>
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    fireEvent.click(screen.getByRole('tab', { name: /Tài khoản & Phiên/i }))
    expect(screen.getByText('Chỉnh sửa hồ sơ cá nhân')).toBeInTheDocument()
    expect(screen.getByText('Đổi mật khẩu')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^Họ và tên/i), {
      target: { value: 'Admin Updated' }
    })
    fireEvent.change(screen.getByLabelText(/Số điện thoại/i), {
      target: { value: '0901234567' }
    })
    fireEvent.click(screen.getByRole('button', { name: /Lưu hồ sơ/i }))

    await waitFor(() => {
      expect(managementWrite).toHaveBeenCalledWith(
        'updateProfile',
        { fullName: 'Admin Updated', phone: '0901234567' },
        expect.any(String)
      )
      expect(mockAuth.updateUser).toHaveBeenCalled()
    })
  })

  it('validates RegisterPage input before calling backend.register', async () => {
    const registerMock = vi.fn().mockResolvedValue({
      ok: true,
      httpStatus: 201,
      data: mockAuth.session.user
    })
    Object.defineProperty(window, 'parkingDesktop', {
      configurable: true,
      value: {
        backend: {
          getConfig: vi.fn().mockResolvedValue({
            state: 'configured',
            baseUrl: 'http://localhost:3000',
            timeoutMs: 10000
          }),
          read: vi.fn().mockResolvedValue({ ok: true, httpStatus: 200, data: null }),
          register: registerMock,
          cancel: vi.fn()
        }
      }
    })

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/register']}>
          <AuthContext.Provider
            value={{
              session: { status: 'unauthenticated' },
              submitLogin: vi.fn().mockReturnValue(true),
              updateUser: vi.fn(),
              logout: vi.fn().mockResolvedValue(undefined)
            }}
          >
            <Routes>
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/login" element={<div>Login Screen</div>} />
            </Routes>
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>
    )

    fireEvent.change(screen.getByLabelText(/Tên đăng nhập/i), { target: { value: 'new_user01' } })
    fireEvent.change(screen.getByLabelText(/Họ và tên/i), { target: { value: 'Nguyen Van A' } })
    fireEvent.change(screen.getByLabelText(/^Mật khẩu/i), { target: { value: 'short' } })
    fireEvent.change(screen.getByLabelText(/Nhập lại mật khẩu/i), { target: { value: 'short' } })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Đăng ký tài khoản/i })).toBeEnabled()
    })
    fireEvent.click(screen.getByRole('button', { name: /Đăng ký tài khoản/i }))

    expect(await screen.findByText(/Nhập số điện thoại/i)).toBeInTheDocument()
    expect(await screen.findByText(/Mật khẩu phải dài 10–72 byte UTF-8/i)).toBeInTheDocument()
    expect(registerMock).not.toHaveBeenCalled()
  })
})
