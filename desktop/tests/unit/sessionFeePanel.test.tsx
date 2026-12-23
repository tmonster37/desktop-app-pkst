import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { SessionFeePanel } from '../../src/renderer/src/components/SessionFeePanel'

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,MOCKQR')
  }
}))

describe('SessionFeePanel', () => {
  it('assesses an unbilled CLOSED session and creates a PayOS QR payment', async () => {
    const managementRead = vi.fn().mockResolvedValue({
      ok: false,
      error: { kind: 'not-found', httpStatus: 404 }
    })
    const managementWrite = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        httpStatus: 200,
        data: {
          sessionId: '00000000-0000-0000-0000-000000000099',
          amountVnd: '10000',
          receiptId: null
        }
      })
      .mockResolvedValueOnce({
        ok: true,
        httpStatus: 200,
        data: {
          sessionId: '00000000-0000-0000-0000-000000000099',
          amountVnd: '10000',
          receiptId: null,
          qrOrderId: '00000000-0000-0000-0000-000000000123',
          qrStatus: 'PENDING',
          qrPayload: 'VIETQR-TEST-PAYLOAD',
          checkoutUrl: 'https://pay.payos.vn/web/test',
          qrExpiresAt: '2026-12-23T12:00:00Z'
        }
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

    const onNotify = vi.fn()
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    })

    render(
      <QueryClientProvider client={client}>
        <SessionFeePanel
          sessionId="00000000-0000-0000-0000-000000000099"
          onNotify={onNotify}
        />
      </QueryClientProvider>
    )

    const assessBtn = await screen.findByRole('button', { name: 'Tính phí phiên này' })
    fireEvent.click(assessBtn)

    await waitFor(() => expect(screen.getByText(/10\.000 ₫/)).toBeInTheDocument())
    expect(managementWrite).toHaveBeenCalledWith(
      'parkingAssess',
      { id: '00000000-0000-0000-0000-000000000099', vehicleType: 'CAR' },
      expect.any(String)
    )

    const qrBtn = screen.getByRole('button', { name: /Tạo mã QR PayOS/i })
    fireEvent.click(qrBtn)

    await waitFor(() =>
      expect(screen.getByAltText('Mã QR PayOS phí gửi xe')).toBeInTheDocument()
    )
    expect(screen.getByRole('button', { name: /Đối soát/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mở link PayOS/i })).toBeInTheDocument()
  })
})
