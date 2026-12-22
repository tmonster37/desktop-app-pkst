import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { DetailPane } from '../../src/renderer/src/components/ui/DetailPane'
import { AuthContext, type AuthStore } from '../../src/renderer/src/auth/authStore'
import { BookingsPage } from '../../src/renderer/src/pages/BookingsPage'
import { UsersPage } from '../../src/renderer/src/pages/ManagementPages'

function createAdminAuth(): AuthStore {
  return {
    session: {
      status: 'authenticated',
      user: {
        id: '11111111-1111-1111-1111-111111111111',
        username: 'admin1',
        fullName: 'Quản trị viên',
        role: 'ADMIN',
        status: 'ACTIVE',
        phone: null,
        createdAt: '2026-12-01T00:00:00Z'
      }
    },
    submitLogin: vi.fn().mockReturnValue(true),
    updateUser: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined)
  }
}

describe('Functional-First Workflow Components', () => {
  it('closes DetailPane on Escape key press', () => {
    const onClose = vi.fn()
    render(
      <DetailPane open title="Chi tiết ESP32-02" onClose={onClose}>
        <p>Thông tin thiết bị</p>
      </DetailPane>
    )
    expect(screen.getByText('Chi tiết ESP32-02')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('invalidates stale booking availability when time window changes', async () => {
    const managementRead = vi.fn((resource: string) => {
      if (resource === 'myBookings') {
        return Promise.resolve({ ok: true, httpStatus: 200, data: { items: [], page: 0, totalPages: 0, totalElements: 0 } })
      }
      return Promise.resolve({
        ok: true,
        httpStatus: 200,
        data: [
          { id: 'slot-1', code: 'S1', available: true },
          { id: 'slot-2', code: 'S2', available: false }
        ]
      })
    })
    Object.defineProperty(window, 'parkingDesktop', {
      configurable: true,
      value: {
        backend: {
          managementRead,
          managementWrite: vi.fn(),
          cancel: vi.fn()
        }
      }
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <AuthContext.Provider value={createAdminAuth()}>
          <MemoryRouter>
            <BookingsPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    )

    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra chỗ trống/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /S1/i })).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Gửi yêu cầu giữ chỗ/i })).toBeInTheDocument()

    const startField = screen.getByLabelText(/Bắt đầu/i)
    fireEvent.change(startField, { target: { value: '2027-05-01T10:00' } })
    expect(screen.getByText(/Khung giờ đã thay đổi/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Gửi yêu cầu giữ chỗ/i })).not.toBeInTheDocument()
  })

  it('preserves draft edits in UsersPage when saving fails and shows dirty guard', async () => {
    const managementRead = vi.fn().mockResolvedValue({
      ok: true,
      httpStatus: 200,
      data: {
        items: [
          {
            id: '22222222-2222-2222-2222-222222222222',
            username: 'nguyen.anh',
            fullName: 'Nguyễn Thị Ánh',
            role: 'USER',
            status: 'ACTIVE',
            phone: '0912345678',
            createdAt: '2026-12-01T00:00:00Z'
          }
        ],
        page: 0,
        totalPages: 1,
        totalElements: 1
      }
    })
    const managementWrite = vi.fn().mockResolvedValue({
      ok: false,
      error: { kind: 'invalid-request', httpStatus: 400 }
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

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <AuthContext.Provider value={createAdminAuth()}>
          <MemoryRouter>
            <UsersPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    )

    await waitFor(() => expect(screen.getByText('nguyen.anh')).toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))

    const nameInput = screen.getByLabelText(/Họ tên/i)
    fireEvent.change(nameInput, { target: { value: 'Nguyễn Ánh Updated' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await waitFor(() =>
      expect(screen.getAllByText(/Bản nháp đã nhập vẫn được giữ lại/i).length).toBeGreaterThan(0)
    )
    expect(screen.getByLabelText(/Họ tên/i)).toHaveValue('Nguyễn Ánh Updated')

    // Trying to close while dirty triggers inline warning
    fireEvent.click(screen.getByRole('button', { name: 'Đóng chi tiết' }))
    expect(screen.getByText(/Bạn có thay đổi chưa lưu/i)).toBeInTheDocument()
  })
})
