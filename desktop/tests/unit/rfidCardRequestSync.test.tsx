import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { RfidPage } from '../../src/renderer/src/pages/ManagementPages'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
})

vi.mock('../../src/renderer/src/auth/authStore', () => ({
  useAuth: () => ({
    session: {
      status: 'authenticated',
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        username: 'admin',
        fullName: 'Admin',
        role: 'ADMIN',
        status: 'ACTIVE',
        licensePlates: []
      }
    }
  })
}))

describe('RfidPage card request fulfillment sync', () => {
  it('refetches cardRequests after assigning a card and displays FULFILLED status with UID', async () => {
    let requestStatus: 'PAID' | 'FULFILLED' = 'PAID'
    let assignedUid: string | null = null
    const ownerId = '00000000-0000-0000-0000-000000000099'
    const cardId = '00000000-0000-0000-0000-000000000077'
    const reqId = '00000000-0000-0000-0000-000000000055'

    const managementRead = vi.fn().mockImplementation(async (resource: string) => {
      if (resource === 'cards') {
        return {
          ok: true,
          httpStatus: 200,
          data: {
            items: assignedUid
              ? [
                  {
                    id: cardId,
                    uid: assignedUid,
                    ownerId,
                    ownerName: 'vodanhtieutot1',
                    status: 'ENABLED',
                    effectiveStatus: 'ACTIVE',
                    expiresAt: '2027-03-23T00:00:00Z',
                    hasOpenSession: false,
                    createdAt: '2026-12-23T09:00:00Z'
                  }
                ]
              : [],
            page: 0,
            size: 20,
            totalPages: 1,
            totalElements: assignedUid ? 1 : 0
          }
        }
      }
      if (resource === 'cardRequests') {
        return {
          ok: true,
          httpStatus: 200,
          data: {
            items: [
              {
                id: reqId,
                userId: ownerId,
                username: 'user1',
                userFullName: 'vodanhtieutot1',
                packageId: '00000000-0000-0000-0000-000000000030',
                packageCode: 'D90',
                amountVnd: 80000,
                currency: 'VND',
                paymentMode: 'payos',
                licensePlates: ['30A-523.52'],
                status: requestStatus,
                qrPayload: null,
                checkoutUrl: null,
                expiresAt: '2026-12-23T10:00:00Z',
                paidAt: '2026-12-23T09:00:00Z',
                assignedCardId: assignedUid ? cardId : null,
                assignedCardUid: assignedUid,
                fulfilledAt: assignedUid ? '2026-12-23T09:05:00Z' : null,
                createdAt: '2026-12-23T08:56:00Z',
                message: null
              }
            ],
            totalElements: 1
          }
        }
      }
      return { ok: true, httpStatus: 200, data: { items: [], totalElements: 0 } }
    })

    const managementWrite = vi.fn().mockImplementation(async (action: string, payload: { uid: string }) => {
      if (action === 'createCard') {
        requestStatus = 'FULFILLED'
        assignedUid = payload.uid.toUpperCase()
        return {
          ok: true,
          httpStatus: 201,
          data: {
            id: cardId,
            uid: assignedUid,
            ownerId,
            ownerName: 'vodanhtieutot1',
            status: 'ENABLED',
            effectiveStatus: 'ACTIVE',
            expiresAt: '2027-03-23T00:00:00Z',
            hasOpenSession: false,
            createdAt: '2026-12-23T09:05:00Z'
          }
        }
      }
      return { ok: false, error: { kind: 'unknown' } }
    })

    const read = vi.fn().mockResolvedValue({ ok: true, httpStatus: 200, data: [] })

    Object.defineProperty(window, 'parkingDesktop', {
      configurable: true,
      value: { backend: { managementRead, managementWrite, read, cancel: vi.fn() } }
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <RfidPage />
        </MemoryRouter>
      </QueryClientProvider>
    )

    const assignBtn = await screen.findByRole('button', { name: /Gán thẻ ngay/i })
    expect(screen.getByText('1 chờ gán thẻ')).toBeInTheDocument()

    fireEvent.click(assignBtn)
    fireEvent.change(screen.getByLabelText(/^UID/i), { target: { value: '11223344' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tạo thẻ' }))

    await waitFor(() => expect(managementWrite).toHaveBeenCalledWith(
      'createCard',
      { uid: '11223344', ownerId },
      expect.any(String)
    ))

    await waitFor(() => expect(screen.getByText('Đã gán: 11223344')).toBeInTheDocument())
    expect(screen.getByText('0 chờ gán thẻ')).toBeInTheDocument()
    expect(screen.getByText('1 đã cấp thẻ')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Gán thẻ ngay/i })).not.toBeInTheDocument()
  })
})
