import { Link, Navigate, useSearchParams } from 'react-router'
import { canSendLogin } from '../../../shared/authContract'
import { useBackendConnection } from '../api/useBackendConnection'
import { useAuth } from '../auth/authStore'
import { LoginForm } from '../auth/LoginForm'
import { BackendStatus } from '../components/BackendStatus'
import { Button } from '../components/ui/Controls'
import { routes } from '../routes/routeConfig'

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
        {!configured && config && (
          <p>
            Đặt địa chỉ máy chủ bằng <code>PARKING_API_BASE_URL</code> rồi mở lại ứng dụng.
          </p>
        )}
        {configured && !available && <p>Dùng địa chỉ HTTPS để đăng nhập vào máy chủ từ xa.</p>}
        {backend.message && <p>{backend.message}</p>}
      </section>
    </div>
  )
}
