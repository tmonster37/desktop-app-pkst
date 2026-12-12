import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useManagementPage } from '../../src/renderer/src/api/useManagementPage'
import { AuthContext, type AuthStore } from '../../src/renderer/src/auth/authStore'
import type { AuthenticatedUser } from '../../src/shared/authContract'

afterEach(() => vi.unstubAllGlobals())

function Rows(): React.JSX.Element {
  const query = useManagementPage<string>('cards', { page: 0 })
  return <p>{query.data?.items[0] ?? 'Đang tải'}</p>
}

it('deduplicates a shared page and loads a separate result after changing accounts', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  const read = vi.fn().mockImplementation(async () => ({
    ok: true,
    httpStatus: 200,
    data: { items: [read.mock.calls.length === 1 ? 'first-account' : 'second-account'] }
  }))
  vi.stubGlobal('parkingDesktop', { backend: { managementRead: read } })
  const auth = (id: string): AuthStore => ({
    session: { status: 'authenticated', user: { id } as AuthenticatedUser },
    submitLogin: () => false,
    updateUser: () => undefined,
    logout: async () => undefined
  })
  const view = (id: string): React.JSX.Element => (
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth(id)}>
        <Rows />
        <Rows />
      </AuthContext.Provider>
    </QueryClientProvider>
  )

  const screenView = render(view('one'))
  await waitFor(() => expect(screen.getAllByText('first-account')).toHaveLength(2))
  expect(read).toHaveBeenCalledTimes(1)
  screenView.rerender(view('two'))
  expect(screen.queryByText('first-account')).not.toBeInTheDocument()
  await waitFor(() => expect(screen.getAllByText('second-account')).toHaveLength(2))
  expect(read).toHaveBeenCalledTimes(2)
})
