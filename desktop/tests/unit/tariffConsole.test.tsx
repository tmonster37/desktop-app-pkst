import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { TariffConsole } from '../../src/renderer/src/pages/CloseoutPanels'

vi.mock('../../src/renderer/src/auth/authStore', () => ({
  useAuth: () => ({
    session: {
      status: 'authenticated',
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        username: 'admin',
        fullName: 'Admin',
        role: 'ADMIN',
        status: 'ACTIVE'
      }
    }
  })
}))

describe('TariffConsole', () => {
  it('displays active tariffs and creates a new effective tariff', async () => {
    const lotId = '00000000-0000-0000-0000-000000000010'
    const managementRead = vi.fn().mockResolvedValue({
      ok: true,
      httpStatus: 200,
      data: {
        lotId,
        lotCode: 'MAIN',
        items: [
          {
            id: '00000000-0000-0000-0000-000000000021',
            lotId,
            vehicleType: 'CAR',
            effectiveAt: '2026-01-01T00:00:00Z',
            rateVnd: 10000,
            unitMinutes: 60,
            graceMinutes: 15,
            capVnd: 100000
          },
          {
            id: '00000000-0000-0000-0000-000000000022',
            lotId,
            vehicleType: 'MOTORCYCLE',
            effectiveAt: '2026-01-01T00:00:00Z',
            rateVnd: 5000,
            unitMinutes: 60,
            graceMinutes: 15,
            capVnd: 30000
          }
        ]
      }
    })
    const managementWrite = vi.fn().mockResolvedValue({
      ok: true,
      httpStatus: 200,
      data: {
        id: '00000000-0000-0000-0000-000000000023',
        lotId,
        vehicleType: 'CAR',
        effectiveAt: '2026-12-23T10:00:00Z',
        rateVnd: 12000,
        unitMinutes: 60,
        graceMinutes: 15,
        capVnd: 120000
      }
    })

    Object.defineProperty(window, 'parkingDesktop', {
      configurable: true,
      value: { backend: { managementRead, managementWrite, cancel: vi.fn() } }
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <TariffConsole />
      </QueryClientProvider>
    )

    await waitFor(() => expect(screen.getAllByText(/10\.000 ₫/).length).toBeGreaterThan(0))
    expect(screen.getAllByText(/5\.000 ₫/).length).toBeGreaterThan(0)

    fireEvent.change(screen.getByLabelText(/Đơn giá \(VND\)/), { target: { value: '12000' } })
    fireEvent.change(screen.getByLabelText(/Trần tối đa \(VND, 0 = KGH\)/), {
      target: { value: '120000' }
    })
    fireEvent.change(screen.getByLabelText(/Lý do cập nhật biểu giá/), {
      target: { value: 'Điều chỉnh cuối năm' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Thêm biểu giá mới' }))

    await waitFor(() =>
      expect(managementWrite).toHaveBeenCalledWith(
        'createParkingTariff',
        expect.objectContaining({
          lotId,
          vehicleType: 'CAR',
          rateVnd: 12000,
          capVnd: 120000,
          reason: 'Điều chỉnh cuối năm'
        }),
        expect.any(String)
      )
    )
    expect(await screen.findByText(/Đã thêm biểu giá mới cho Ô tô/i)).toBeInTheDocument()
  })
})
