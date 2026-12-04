import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useBackendConnection } from '../api/useBackendConnection'
import type { useTheme } from '../components/ui/useTheme'
import { getRoute } from '../routes/routeConfig'
import { Header } from './Header'
import { Sidebar } from './Sidebar'
import { StatusBar } from './StatusBar'
import { useSidebar, type LayoutContext } from './layoutPreferences'
import '../styles/layout.css'

export function MainLayout({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  const sidebar = useSidebar()
  const backend = useBackendConnection()
  const [version, setVersion] = useState<string | null>(null)
  const content = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const route = getRoute(pathname)
  const layout: LayoutContext = { ...theme, ...sidebar, version, backend }

  useEffect(() => {
    const bridge = window.parkingDesktop
    if (bridge) void bridge.getAppVersion().then(setVersion, () => setVersion(null))
  }, [])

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
          <Outlet context={layout} />
        </main>
        <StatusBar version={version} backend={backend.status} />
      </div>
    </div>
  )
}
