import { ChevronRight, PanelLeft, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/authStore'
import { Button } from '../components/ui/Controls'
import { Modal } from '../components/ui/Modal'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { routes } from '../routes/routeConfig'
import { BackendStatus } from '../components/BackendStatus'
import type { LayoutContext } from './layoutPreferences'

export function Header({
  current,
  layout
}: {
  current: string
  layout: LayoutContext
}): React.JSX.Element {
  const { session, logout } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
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
        <BackendStatus status={layout.backend.status} announce />
        <ThemeToggle idPrefix="header-theme" value={layout.theme} onChange={layout.setTheme} />
        {session.status === 'authenticated' && (
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<UserRound size={17} />}
              aria-haspopup="dialog"
              data-user-menu
              onClick={() => setProfileOpen(true)}
            >
              <span className="shell-user-name">
                {session.user.fullName} · {session.user.role}
              </span>
            </Button>
            <Modal
              title="Tài khoản"
              open={profileOpen}
              onClose={() => setProfileOpen(false)}
              footer={
                <Button variant="outline" data-user-logout onClick={() => void logout()}>
                  Đăng xuất
                </Button>
              }
            >
              <dl className="shell-profile">
                <dt>Họ và tên</dt>
                <dd>{session.user.fullName}</dd>
                <dt>Tên đăng nhập</dt>
                <dd data-profile-username>{session.user.username}</dd>
                <dt>Vai trò</dt>
                <dd data-profile-role>{session.user.role}</dd>
              </dl>
            </Modal>
          </>
        )}
      </div>
    </header>
  )
}
