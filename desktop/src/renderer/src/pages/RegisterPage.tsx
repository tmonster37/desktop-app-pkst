import { useState, type FormEvent } from 'react'
import { ArrowRight, LockKeyhole, Phone, UserPlus, UserRound } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router'
import {
  canSendLogin,
  isPasswordLength,
  isPhone,
  isUsername,
  normalizeUsername
} from '../../../shared/authContract'
import { ApiRequestError, authService } from '../api/services'
import { useBackendConnection } from '../api/useBackendConnection'
import { useAuth } from '../auth/authStore'
import { PasswordInput } from '../auth/PasswordInput'
import { BackendStatus } from '../components/BackendStatus'
import { BrandLogo } from '../components/BrandLogo'
import { Button, Input } from '../components/ui/Controls'
import { routes } from '../routes/routeConfig'

type FieldErrors = {
  username?: string
  fullName?: string
  phone?: string
  password?: string
  confirmPassword?: string
}

function registerErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) return 'Không đăng ký được tài khoản.'
  const code = error.details.code
  if (code === 'USERNAME_TAKEN') return 'Tên đăng nhập đã tồn tại.'
  if (code === 'REGISTRATION_RATE_LIMITED' || error.details.kind === 'rate-limited')
    return 'Bạn thử đăng ký quá nhanh. Vui lòng đợi ít phút rồi thử lại.'
  if (code === 'ALREADY_AUTHENTICATED') return 'Bạn đã đăng nhập sẵn trong phiên này.'
  if (
    error.details.kind === 'network' ||
    error.details.kind === 'timeout' ||
    error.details.kind === 'unavailable'
  ) {
    return 'Không kết nối được tới máy chủ.'
  }
  return 'Không đăng ký được tài khoản. Kiểm tra thông tin đã nhập.'
}

export function RegisterPage(): React.JSX.Element {
  const { session } = useAuth()
  const navigate = useNavigate()
  const backend = useBackendConnection(false)
  const { config, checking, status, test } = backend

  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)

  if (session.status === 'authenticated') return <Navigate to={routes.dashboard.path} replace />

  const configured = config?.state === 'configured'
  const available = configured && canSendLogin(config.baseUrl)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!available || busy) return
    const normalizedUser = normalizeUsername(username)
    const trimmedName = fullName.trim()
    const trimmedPhone = phone.trim()
    const nextErrors: FieldErrors = {}

    if (!normalizedUser) nextErrors.username = 'Nhập tên đăng nhập.'
    else if (!isUsername(normalizedUser))
      nextErrors.username = 'Dùng 3–50 ký tự gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.'

    if (!trimmedName) nextErrors.fullName = 'Nhập họ và tên.'
    else if (trimmedName.length > 100) nextErrors.fullName = 'Họ tên tối đa 100 ký tự.'

    if (!trimmedPhone) nextErrors.phone = 'Nhập số điện thoại.'
    else if (!isPhone(trimmedPhone))
      nextErrors.phone = 'Số điện thoại phải dài 7–20 ký tự số hợp lệ.'

    if (!isPasswordLength(password)) nextErrors.password = 'Mật khẩu phải dài 10–72 byte UTF-8.'

    if (confirmPassword !== password)
      nextErrors.confirmPassword = 'Mật khẩu xác nhận không khớp.'

    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean)) return

    setBusy(true)
    setFeedback('')
    try {
      await authService.register({
        username: normalizedUser,
        password,
        fullName: trimmedName,
        phone: trimmedPhone
      })
      void navigate(`${routes.login.path}?registered=1`, { replace: true })
    } catch (error) {
      setFeedback(registerErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-login auth-register">
      <BrandLogo variant="symbol" size="sm" theme="auto" showText className="auth-register-brand" />
      <h1 id="login-title">{routes.register.title}</h1>
      <p className="auth-login-description">{routes.register.description}</p>
      <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)} aria-busy={busy}>
        <Input
          id="register-username"
          name="username"
          label="Tên đăng nhập"
          autoComplete="username"
          required
          disabled={busy}
          spellCheck={false}
          autoCapitalize="none"
          value={username}
          error={errors.username}
          prefix={<UserRound size={17} />}
          onChange={(e) => {
            setUsername(e.target.value)
            if (errors.username) setErrors({ ...errors, username: undefined })
          }}
        />
        <Input
          id="register-fullname"
          name="fullName"
          label="Họ và tên"
          autoComplete="name"
          required
          disabled={busy}
          maxLength={100}
          value={fullName}
          error={errors.fullName}
          prefix={<UserPlus size={17} />}
          onChange={(e) => {
            setFullName(e.target.value)
            if (errors.fullName) setErrors({ ...errors, fullName: undefined })
          }}
        />
        <Input
          id="register-phone"
          name="phone"
          label="Số điện thoại"
          autoComplete="tel"
          required
          disabled={busy}
          maxLength={20}
          placeholder="VD: 0912345678"
          value={phone}
          error={errors.phone}
          prefix={<Phone size={17} />}
          onChange={(e) => {
            setPhone(e.target.value)
            if (errors.phone) setErrors({ ...errors, phone: undefined })
          }}
        />
        <PasswordInput
          id="register-password"
          name="password"
          label="Mật khẩu (10–72 ký tự)"
          visible={showPassword}
          setVisible={setShowPassword}
          autoComplete="new-password"
          required
          disabled={busy}
          value={password}
          error={errors.password}
          prefix={<LockKeyhole size={17} />}
          onChange={(e) => {
            setPassword(e.target.value)
            if (errors.password) setErrors({ ...errors, password: undefined })
          }}
        />
        <PasswordInput
          id="register-confirm-password"
          name="confirmPassword"
          label="Nhập lại mật khẩu"
          visible={showConfirm}
          setVisible={setShowConfirm}
          autoComplete="new-password"
          required
          disabled={busy}
          value={confirmPassword}
          error={errors.confirmPassword}
          prefix={<LockKeyhole size={17} />}
          onChange={(e) => {
            setConfirmPassword(e.target.value)
            if (errors.confirmPassword) setErrors({ ...errors, confirmPassword: undefined })
          }}
        />
        {feedback && (
          <p className="auth-feedback" role="alert">
            {feedback}
          </p>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={!available}
          loading={busy}
          icon={<ArrowRight size={18} />}
        >
          {busy ? 'Đang đăng ký' : 'Đăng ký tài khoản'}
        </Button>
      </form>
      <p className="auth-switch">
        Đã có tài khoản? <Link to={routes.login.path}>Quay lại đăng nhập</Link>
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
      </section>
    </div>
  )
}
