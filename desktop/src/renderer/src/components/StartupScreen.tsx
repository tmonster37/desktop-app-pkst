import { useEffect, useState } from 'react'
import { useAppVersion } from '../layout/useAppVersion'
import { BrandLogo } from './BrandLogo'

export function StartupScreen(): React.JSX.Element {
  const version = useAppVersion()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 15000)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <main className="brand-splash" role="status">
      <BrandLogo variant="app-icon" size="xl" showText={false} />
      <div className="brand-splash-name">
        <strong>MAIN</strong>
        <span>Smart Parking</span>
      </div>
      {version && <span className="brand-splash-version">v{version}</span>}
      {slow ? (
        <button type="button" onClick={() => window.location.reload()}>
          Khởi động lại giao diện
        </button>
      ) : (
        <span className="brand-splash-status">
          <span className="brand-splash-spinner" aria-hidden="true" />
          Đang kiểm tra phiên đăng nhập…
        </span>
      )}
    </main>
  )
}
