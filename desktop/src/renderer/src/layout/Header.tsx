import { Activity, ChevronRight, Clock, PanelLeft, Pause, Search, UserRound } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../auth/authStore'
import { Button } from '../components/ui/Controls'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import { routes } from '../routes/routeConfig'
import { BackendStatus } from '../components/BackendStatus'
import { useMonitoringStore } from '../stores/monitoringStore'
import type { LayoutContext } from './layoutPreferences'

const shortTime = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
})

export function Header({
  current,
  layout,
  onOpenCommandPalette
}: {
  current: string
  layout: LayoutContext
  onOpenCommandPalette?: () => void
}): React.JSX.Element {
  const { session, logout } = useAuth()
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const lastUpdatedAt = useMonitoringStore((state) => state.lastUpdatedAt)
  const setAutoRefresh = useMonitoringStore((state) => state.setAutoRefresh)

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
                <span>Bãi đỗ MAIN</span>
              ) : (
                <Link to={routes.dashboard.path}>Bãi đỗ MAIN</Link>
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
        {onOpenCommandPalette && (
          <button
            type="button"
            className="cmd-trigger"
            onClick={onOpenCommandPalette}
            aria-label="Mở bảng lệnh nhanh (Ctrl+K)"
            title="Tìm trang, thao tác hoặc xe đang gửi (Ctrl+K)"
          >
            <Search size={14} aria-hidden="true" />
            <span>Tìm nhanh</span>
            <kbd className="cmd-kbd">Ctrl+K</kbd>
          </button>
        )}
        <BackendStatus status={layout.backend.status} announce />
        <button
          type="button"
          className={`shell-live-pill ${autoRefresh ? 'is-active' : 'is-paused'}`}
          aria-pressed={autoRefresh}
          title={
            autoRefresh
              ? `Đang tự làm mới mỗi ${parkingIntervalMs / 1000}s — bấm để tạm dừng`
              : 'Đang tạm dừng tự làm mới — bấm để bật lại'
          }
          onClick={() => setAutoRefresh(!autoRefresh)}
        >
          {autoRefresh ? (
            <Activity size={14} aria-hidden="true" />
          ) : (
            <Pause size={14} aria-hidden="true" />
          )}
          <span>{autoRefresh ? `Live · ${parkingIntervalMs / 1000}s` : 'Tạm dừng'}</span>
        </button>
        {lastUpdatedAt !== null && (
          <span className="shell-topbar-time" title="Thời điểm cập nhật dữ liệu thành công gần nhất">
            <Clock size={14} aria-hidden="true" />
            <span>{shortTime.format(new Date(lastUpdatedAt))}</span>
          </span>
        )}
        <ThemeToggle idPrefix="header-theme" value={layout.theme} onChange={layout.setTheme} />
        {session.status === 'authenticated' && (
          <Link
            to={routes.settings.path}
            className="shell-connection shell-user-link"
            title={`${session.user.username} · ${session.user.role}`}
          >
            <UserRound size={16} aria-hidden="true" />
            <span className="shell-user-name">
              {session.user.fullName} · {session.user.role}
            </span>
          </Link>
        )}
        <Button variant="ghost" size="sm" onClick={() => void logout()}>
          Đăng xuất
        </Button>
      </div>
    </header>
  )
}
