import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { DetailPane } from '../../src/renderer/src/components/ui/DetailPane'
import { AuthContext, type AuthStore } from '../../src/renderer/src/auth/authStore'
import { BookingsPage } from '../../src/renderer/src/pages/BookingsPage'
import { RfidPage, UsersPage } from '../../src/renderer/src/pages/ManagementPages'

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
        licensePlates: [],
        createdAt: '2026-12-01T00:00:00Z'
      }
    },
    submitLogin: vi.fn().mockReturnValue(true),
    updateUser: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined)
  }
}

function createUserAuth(): AuthStore {
  return {
    session: {
      status: 'authenticated',
      user: {
        id: '33333333-3333-3333-3333-333333333333',
        username: 'user1',
        fullName: 'Khách hàng A',
        role: 'USER',
        status: 'ACTIVE',
        phone: '0912345678',
        licensePlates: ['30A-123.45'],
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
            licensePlates: ['30A-123.45'],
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

  it('allows Admin to search users by license plate', async () => {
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
            licensePlates: ['30A-123.45', '29B-678.90'],
            createdAt: '2026-12-01T00:00:00Z'
          }
        ],
        page: 0,
        totalPages: 1,
        totalElements: 1
      }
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
            <UsersPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    )

    const plateFilter = screen.getByLabelText(/Tìm theo biển số xe/i)
    fireEvent.change(plateFilter, { target: { value: '30A-123' } })

    await waitFor(() =>
      expect(managementRead).toHaveBeenCalledWith(
        'users',
        expect.objectContaining({ licensePlate: '30A-123' }),
        expect.any(String)
      )
    )
    expect(await screen.findByText('30A-123.45, 29B-678.90')).toBeInTheDocument()
  })

  it('guides USER through card request popup (plates >= 1 + payment) and shows thank-you message', async () => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute('open', '')
      }
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close() {
        this.removeAttribute('open')
      }
    }
    const managementRead = vi.fn((resource: string) => {
      if (resource === 'cards') {
        return Promise.resolve({
          ok: true,
          httpStatus: 200,
          data: { items: [], page: 0, totalPages: 0, totalElements: 0 }
        })
      }
      if (resource === 'myLicensePlates') {
        return Promise.resolve({
          ok: true,
          httpStatus: 200,
          data: {
            items: [],
            totalElements: 0,
            totalCount: 0,
            hasActiveCard: false
          }
        })
      }
      return Promise.resolve({
        ok: true,
        httpStatus: 200,
        data: { items: [], totalElements: 0 }
      })
    })
    const managementWrite = vi.fn((action: string) => {
      if (action === 'createCardRequest') {
        return Promise.resolve({
          ok: true,
          httpStatus: 201,
          data: {
            id: '55555555-5555-5555-5555-555555555555',
            userId: '33333333-3333-3333-3333-333333333333',
            packageId: '00000000-0000-0000-0000-000000000030',
            packageCode: 'D30',
            amountVnd: 30000,
            currency: 'VND',
            paymentMode: 'mock',
            licensePlates: ['30A-256.34', '29B-999.88'],
            status: 'PENDING',
            qrPayload: 'CARD_REQUEST:55555555-5555-5555-5555-555555555555',
            expiresAt: '2026-12-23T01:00:00Z',
            paidAt: null,
            createdAt: '2026-12-23T00:45:00Z',
            message: null
          }
        })
      }
      return Promise.resolve({
        ok: true,
        httpStatus: 200,
        data: {
          id: '55555555-5555-5555-5555-555555555555',
          userId: '33333333-3333-3333-3333-333333333333',
          packageId: '00000000-0000-0000-0000-000000000030',
          packageCode: 'D30',
          amountVnd: 30000,
          currency: 'VND',
          paymentMode: 'mock',
          licensePlates: ['30A-123.45', '29B1-999.88'],
          status: 'PAID',
          qrPayload: null,
          expiresAt: '2026-12-23T01:00:00Z',
          paidAt: '2026-12-23T00:46:00Z',
          createdAt: '2026-12-23T00:45:00Z',
          message: 'Yêu cầu cấp thẻ thành công. Cảm ơn quý khách!'
        }
      })
    })
    Object.defineProperty(window, 'parkingDesktop', {
      configurable: true,
      value: {
        backend: {
          read: vi.fn().mockResolvedValue({
            ok: true,
            httpStatus: 200,
            data: [
              {
                id: '00000000-0000-0000-0000-000000000030',
                code: 'D30',
                name: 'Gói 30 ngày',
                durationDays: 30,
                priceVnd: 30000,
                currency: 'VND'
              }
            ]
          }),
          managementRead,
          managementWrite,
          cancel: vi.fn()
        }
      }
    })

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <AuthContext.Provider value={createUserAuth()}>
          <MemoryRouter>
            <RfidPage />
          </MemoryRouter>
        </AuthContext.Provider>
      </QueryClientProvider>
    )

    // User can search own license plates
    const plateSearchInput = screen.getByLabelText(/Tìm kiếm biển số xe/i)
    fireEvent.change(plateSearchInput, { target: { value: '30A' } })
    await waitFor(() =>
      expect(managementRead).toHaveBeenCalledWith(
        'myLicensePlates',
        { search: '30A' },
        expect.any(String)
      )
    )

    // Step 1: Click "Yêu cầu cấp thẻ"
    fireEvent.click(screen.getByRole('button', { name: /Yêu cầu cấp thẻ/i }))
    expect(screen.getByText('Yêu cầu cấp thẻ RFID')).toBeInTheDocument()

    // Step 2: Must enter at least 1 license plate before proceeding
    const continueBtn = screen.getByRole('button', { name: /Tiếp tục thanh toán/i })
    expect(continueBtn).toBeDisabled()

    fireEvent.change(screen.getByLabelText(/Biển số xe 1/i), { target: { value: '30A-256.34' } })
    fireEvent.click(screen.getByRole('button', { name: /Thêm biển số xe/i }))
    fireEvent.change(screen.getByLabelText(/Biển số xe 2/i), { target: { value: '29B-999.88' } })
    expect(continueBtn).toBeEnabled()
    fireEvent.click(continueBtn)

    // Payment confirmation step
    const payBtn = await screen.findByRole('button', { name: /Xác nhận thanh toán thành công/i })
    fireEvent.click(payBtn)

    // Step 3: Success message + "Cảm ơn quý khách!"
    expect(
      await screen.findByRole('heading', { name: 'Yêu cầu cấp thẻ thành công!' })
    ).toBeInTheDocument()
    expect(screen.getByText('Cảm ơn quý khách!')).toBeInTheDocument()
  })
})
