import { lazy, Suspense } from 'react'
import Versions from './components/Versions'
import { useTheme } from './components/ui/useTheme'

const Showcase =
  import.meta.env.DEV || import.meta.env.VITE_COMPONENT_SHOWCASE === 'true'
    ? lazy(() => import('./ComponentShowcase'))
    : null

function App(): React.JSX.Element {
  const theme = useTheme()
  if (Showcase) {
    return (
      <Suspense
        fallback={
          <main className="app-welcome" role="status">
            Đang tải bộ giao diện…
          </main>
        }
      >
        <Showcase {...theme} />
      </Suspense>
    )
  }

  return (
    <main className="app-welcome">
      <h1>MAIN Smart Parking</h1>
      <p>Ứng dụng quản lý bãi đỗ xe</p>
      <Versions />
    </main>
  )
}

export default App
