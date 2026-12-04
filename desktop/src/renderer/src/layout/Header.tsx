import { ChevronRight, PanelLeft, Unplug, UserRound } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '../components/ui/Controls'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { routes } from '../routes/routeConfig'
import { backendStatus, type LayoutContext } from './layoutPreferences'

export function Header({
  current,
  layout
}: {
  current: string
  layout: LayoutContext
}): React.JSX.Element {
  return (
    <header className="shell-topbar">
      <div className="shell-topbar-left">
        <Button
          variant="outline"
          size="sm"
          className="shell-icon-button"
          data-sidebar-toggle
          aria-controls="app-sidebar"
          aria-expanded={!layout.collapsed}
          aria-label={layout.collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          onClick={() => layout.setCollapsed(!layout.collapsed)}
        >
          <PanelLeft size={18} aria-hidden="true" />
        </Button>
        <nav aria-label="Breadcrumb" className="shell-breadcrumb">
          <ol>
            <li>
              {current === routes.dashboard.title ? (
                <span>MAIN Desktop</span>
              ) : (
                <Link to={routes.dashboard.path}>MAIN Desktop</Link>
              )}
            </li>
            <li>
              <ChevronRight size={14} aria-hidden="true" />
              <span aria-current="page">{current}</span>
            </li>
          </ol>
        </nav>
      </div>
      <div className="shell-topbar-actions">
        <span className="shell-connection">
          <Unplug size={15} aria-hidden="true" />
          <span>Backend: {backendStatus}</span>
        </span>
        <ThemeToggle idPrefix="header-theme" value={layout.theme} onChange={layout.setTheme} />
        <Button variant="ghost" size="sm" disabled icon={<UserRound size={17} />}>
          Chưa đăng nhập
        </Button>
      </div>
    </header>
  )
}
