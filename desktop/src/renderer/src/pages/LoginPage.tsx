import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { canSendLogin } from '../../../shared/authContract'
import { useBackendConnection } from '../api/useBackendConnection'
import { useAuth } from '../auth/authStore'
import { LoginForm } from '../auth/LoginForm'
import { BackendStatus } from '../components/BackendStatus'
import { BrandLogo } from '../components/BrandLogo'
import { Button, Input } from '../components/ui/Controls'
import { routes } from '../routes/routeConfig'

function ServerEditor({
  url,
  timeout,
  defaultOpen = false
}: {
  url: string
  timeout: number
  defaultOpen?: boolean
}): React.JSX.Element {
  const [address, setAddress] = useState(url)
  const [timeoutMs, setTimeoutMs] = useState(String(timeout))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const saved = await window.parkingDesktop.backend.saveServerConfig(address.trim(), timeoutMs)
      setMessage(saved ? 'Đã lưu. Mở lại ứng dụng để kết nối.' : 'Không lưu được. Kiểm tra URL và thời gian chờ.')
      if (saved) return
    } catch {
      setMessage('Không thể ghi cấu hình máy chủ.')
    }
    setBusy(false)
  }

  return (
    <details open={defaultOpen}>
      <summary>Cấu hình máy chủ</summary>
      <form className="auth-form" onSubmit={(event) => void save(event)}>
        <Input label="URL máy chủ" value={address} onChange={(e) => setAddress(e.target.value)}
          placeholder="https://parking.example" autoComplete="off" maxLength={2048} />
        <Input label="Thời gian chờ (ms)" type="number" min={250} max={30000}
          value={timeoutMs} onChange={(e) => setTimeoutMs(e.target.value)} />
        <p>Dùng HTTPS khi kết nối từ xa. Để trống URL để đặt lại máy chủ đã lưu.</p>
        <Button type="submit" loading={busy} disabled={busy}>Lưu và thoát</Button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  )
}

export function LoginPage(): React.JSX.Element {
  const { session } = useAuth()
  const [searchParams] = useSearchParams()
  const backend = useBackendConnection(false)
  const { config, checking, status, test } = backend
  if (session.status === 'authenticated') return <Navigate to={routes.dashboard.path} replace />

  const registered = searchParams.get('registered') === '1'
  const configured = config?.state === 'configured'
  const available = configured && canSendLogin(config.baseUrl)
  return (
    <div className="auth-login">
      <BrandLogo variant="symbol" size="lg" theme="auto" showText className="auth-login-brand" />
      <h1 id="login-title">{routes.login.title}</h1>
      <p className="auth-login-description">{routes.login.description}</p>
      {registered && (
        <p className="auth-notice" role="status">
          Đăng ký thành công. Hãy đăng nhập bằng tài khoản vừa tạo.
        </p>
      )}
      {session.status === 'expired' && (
        <p role="alert">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</p>
      )}
      {session.status === 'unavailable' && (
        <p role="alert">
          Chưa thể kiểm tra phiên vì không kết nối được máy chủ. Hãy thử đăng nhập lại khi kết nối
          phục hồi.
        </p>
      )}
      <LoginForm available={available} />
      <p className="auth-switch">
        Chưa có tài khoản? <Link to={routes.register.path}>Đăng ký tài khoản mới</Link>
      </p>
      <section className="auth-connection" aria-label="Kết nối máy chủ">
        <div className="auth-connection-row">
          <BackendStatus status={status} announce />
          {configured && (
            <Button variant="ghost" size="sm" loading={checking} onClick={test}>
              Kiểm tra lại
            </Button>
          )}
        </div>
        {configured && <p className="auth-server-address">{config.baseUrl}</p>}
        {config?.managedByEnvironment && <p>Cấu hình kết nối do môi trường khởi chạy quản lý.</p>}
        {config && !config.managedByEnvironment && (
          <ServerEditor
            url={config.baseUrl ?? ''}
            timeout={config.timeoutMs}
            defaultOpen={!configured}
          />
        )}
        {configured && !available && <p>Dùng địa chỉ HTTPS để đăng nhập vào máy chủ từ xa.</p>}
        {backend.message && <p>{backend.message}</p>}
      </section>
    </div>
  )
}
