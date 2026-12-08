import { useState, type FormEvent } from 'react'
import { ArrowRight, LockKeyhole, UserRound } from 'lucide-react'
import { isUsername, normalizeUsername } from '../../../shared/authContract'
import { Button, Input } from '../components/ui/Controls'
import { useAuth } from './authStore'
import { loginFeedback } from './loginFeedback'
import { PasswordInput } from './PasswordInput'

type FieldErrors = { username?: string; password?: string }

export function LoginForm({ available }: { available: boolean }): React.JSX.Element {
  const { session, submitLogin } = useAuth()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [visible, setVisible] = useState(false)
  const busy = session.status === 'authenticating'
  const message = session.status === 'error' ? loginFeedback(session.error) : null

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!available || busy) return
    const elements = event.currentTarget.elements
    const usernameInput = elements.namedItem('username') as HTMLInputElement
    const passwordInput = elements.namedItem('password') as HTMLInputElement
    const username = normalizeUsername(usernameInput.value)
    const issues: FieldErrors = {}
    if (!username) issues.username = 'Nhập tên đăng nhập.'
    else if (!isUsername(username))
      issues.username = 'Dùng 3–50 ký tự gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.'
    if (!passwordInput.value) issues.password = 'Nhập mật khẩu.'
    setErrors(issues)
    if (issues.username || issues.password) {
      // Let React render the inline error before focusing its described input.
      requestAnimationFrame(() => (issues.username ? usernameInput : passwordInput).focus())
      return
    }
    if (submitLogin({ username, password: passwordInput.value })) {
      passwordInput.value = ''
      setVisible(false)
    }
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit} aria-busy={busy}>
      <Input
        id="login-username"
        name="username"
        label="Tên đăng nhập"
        autoComplete="username"
        required
        disabled={busy}
        spellCheck={false}
        autoCapitalize="none"
        error={errors.username}
        prefix={<UserRound size={17} />}
        onChange={() => {
          if (errors.username) setErrors({ ...errors, username: undefined })
        }}
      />
      <PasswordInput
        id="login-password"
        name="password"
        label="Mật khẩu"
        visible={visible}
        setVisible={setVisible}
        autoComplete="current-password"
        required
        disabled={busy}
        error={errors.password}
        prefix={<LockKeyhole size={17} />}
        onChange={() => {
          if (errors.password) setErrors({ ...errors, password: undefined })
        }}
      />
      {message && (
        <p className="auth-feedback" role="alert">
          {message}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        disabled={!available}
        loading={busy}
        icon={<ArrowRight size={18} />}
      >
        {busy ? 'Đang đăng nhập' : 'Đăng nhập'}
      </Button>
    </form>
  )
}
