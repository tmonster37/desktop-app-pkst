import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { queryDefaults } from './api/queryDefaults'
import { AuthProvider } from './auth/AuthProvider'
import { useTheme } from './components/ui/useTheme'
import { AppRouter } from './routes/AppRouter'

const queryClient = new QueryClient({ defaultOptions: queryDefaults })

export default function App(): React.JSX.Element {
  const theme = useTheme()
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppRouter theme={theme} />
      </AuthProvider>
    </QueryClientProvider>
  )
}
