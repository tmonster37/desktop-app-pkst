import { CarFront } from 'lucide-react'
import { Outlet } from 'react-router'
import { ThemeToggle } from '../components/ui/ThemeToggle'
import type { useTheme } from '../components/ui/useTheme'
import { useAppVersion } from './useAppVersion'
import '../styles/auth.css'

export function AuthLayout({ theme }: { theme: ReturnType<typeof useTheme> }): React.JSX.Element {
  const version = useAppVersion()
  return (
    <main className="shell-auth">
      <aside className="auth-brand-panel" aria-label="MAIN Smart Parking">
        <div className="shell-auth-brand">
          <span className="shell-brand-mark" aria-hidden="true">
            P
          </span>
          <strong>MAIN Smart Parking</strong>
        </div>
        <div className="auth-brand-content">
          <div className="auth-parking-visual" aria-hidden="true">
            <span />
            <span>
              <CarFront size={50} strokeWidth={1.4} />
            </span>
            <span />
          </div>
          <p className="auth-brand-title">Điều hành bãi đỗ xe</p>
          <p>Quản lý ra vào, thẻ RFID và thiết bị trong một ứng dụng.</p>
        </div>
        <p className="auth-brand-meta">Ứng dụng Windows{version ? ` · v${version}` : ''}</p>
      </aside>
      <section className="auth-workspace" aria-labelledby="login-title">
        <div className="auth-workspace-tools">
          <ThemeToggle idPrefix="login-theme" value={theme.theme} onChange={theme.setTheme} />
        </div>
        <Outlet />
      </section>
    </main>
  )
}
