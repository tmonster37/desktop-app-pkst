import { LoadingSpinner } from '../components/ui/Controls'
import { Suspense, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useBackendConnection } from '../api/useBackendConnection'
import type { useTheme } from '../components/ui/useTheme'
import { useNativeFeatures } from '../hooks/useNativeFeatures'
import { getRoute } from '../routes/routeConfig'
import { Header } from './Header'
import { Sidebar } from './Sidebar'
import { StatusBar } from './StatusBar'
import { useSidebar, type LayoutContext } from './layoutPreferences'
import { useAppVersion } from './useAppVersion'
import '../styles/layout.css'

export function MainLayout({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  const sidebar = useSidebar()
  const backend = useBackendConnection()
  const version = useAppVersion()
  useNativeFeatures(backend)
  const content = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const route = getRoute(pathname)
  const layout: LayoutContext = { ...theme, ...sidebar, version, backend }

  useEffect(() => {
    content.current?.scrollTo(0, 0)
    content.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="shell" data-sidebar={layout.collapsed ? 'collapsed' : 'expanded'}>
      <Sidebar collapsed={layout.collapsed} version={version} activePath={route.path} />
      <div className="shell-workspace">
        <Header current={route.title} layout={layout} />
        <main className="shell-content" id="page-content" ref={content} tabIndex={-1}>
          <Suspense fallback={<LoadingSpinner label="Đang tải màn hình" />}>
            <Outlet context={layout} />
          </Suspense>
        </main>
        <StatusBar version={version} backend={backend.status} />
      </div>
    </div>
  )
}
