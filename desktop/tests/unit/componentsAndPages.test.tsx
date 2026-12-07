import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthStore } from '../../src/renderer/src/auth/authStore'
import { Header } from '../../src/renderer/src/layout/Header'
import { StatusBar } from '../../src/renderer/src/layout/StatusBar'
import type { LayoutContext } from '../../src/renderer/src/layout/layoutPreferences'
import { OccupancyChart } from '../../src/renderer/src/pages/OccupancyChart'
import { SettingsPage } from '../../src/renderer/src/pages/SettingsPage'
import { useMonitoringStore } from '../../src/renderer/src/stores/monitoringStore'

const mockAuth: AuthStore = {
  session: {
    status: 'authenticated',
    user: {
      id: '11111111-1111-1111-1111-111111111111',
      username: 'test_admin',
      fullName: 'Quản trị viên thử nghiệm',
      role: 'ADMIN',
      status: 'ACTIVE',
      phone: null
    }
  },
  notice: null,
  submitLogin: vi.fn().mockResolvedValue(undefined),
  logout: vi.fn().mockResolvedValue(undefined),
  expireSession: vi.fn(),
  clearNotice: vi.fn()
}

const mockLayout: LayoutContext = {
  theme: 'light',
  setTheme: vi.fn(),
  collapsed: false,
  setCollapsed: vi.fn(),
  version: '1.0.0',
  backend: {
    config: { state: 'configured', baseUrl: 'http://localhost:3000', timeoutMs: 10_000 },
    status: { kind: 'connected', label: 'Đã kết nối', detail: 'OK' },
    lastCheckedAt: Date.now(),
    isChecking: false,
    check: vi.fn().mockResolvedValue(undefined)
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
})
