import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CommandPalette } from '../../src/renderer/src/components/CommandPalette'
import type { LayoutContext } from '../../src/renderer/src/layout/layoutPreferences'

const mockNavigate = vi.fn()
let mockRole: 'ADMIN' | 'USER' = 'USER'

vi.mock('react-router', async () => {
  const actual = await vi.importActual<typeof import('react-router')>('react-router')
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('../../src/renderer/src/auth/authStore', () => ({
  useAuth: () => ({
    session: {
      status: 'authenticated',
      user: {
        id: '00000000-0000-0000-0000-000000000001',
        username: 'tester',
        fullName: 'Tester',
        role: mockRole,
        status: 'ACTIVE'
      }
    }
  })
}))

const mockLayout = {
  theme: 'light',
  setTheme: vi.fn(),
  collapsed: false,
  setCollapsed: vi.fn(),
  version: '1.0.0',
  backend: { status: 'connected', checking: false, config: null, result: null, retry: vi.fn() }
} as unknown as LayoutContext

describe('CommandPalette', () => {
  it('filters admin routes by role and navigates or closes on Escape', () => {
    const onClose = vi.fn()
    mockNavigate.mockClear()
    mockRole = 'USER'

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <CommandPalette open onClose={onClose} layout={mockLayout} />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.queryByText('Thiết bị IoT')).not.toBeInTheDocument()
    expect(screen.queryByText('Người dùng')).not.toBeInTheDocument()
    expect(screen.getByText('Bãi đỗ xe')).toBeInTheDocument()

    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Bảng lệnh nhanh' }), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    mockRole = 'ADMIN'
    rerender(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <CommandPalette open onClose={onClose} layout={mockLayout} />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(screen.getByText('Thiết bị IoT')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('option', { name: /Thiết bị IoT/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/devices')
  })
})
