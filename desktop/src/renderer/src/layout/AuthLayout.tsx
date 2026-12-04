import { Outlet } from 'react-router'

export function AuthLayout(): React.JSX.Element {
  return (
    <main className="shell-auth">
      <div className="shell-auth-content">
        <div className="shell-auth-brand">
          <span className="shell-brand-mark" aria-hidden="true">
            P
          </span>
          <strong>MAIN Smart Parking</strong>
        </div>
        <Outlet />
      </div>
    </main>
  )
}
