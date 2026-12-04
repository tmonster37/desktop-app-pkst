import { Eye, EyeOff } from 'lucide-react'
import { Button, Input, type InputProps } from '../components/ui/Controls'

export function PasswordInput({
  disabled,
  visible,
  setVisible,
  ...props
}: Omit<InputProps, 'type' | 'suffix'> & {
  visible: boolean
  setVisible(visible: boolean): void
}): React.JSX.Element {
  const Icon = visible ? EyeOff : Eye
  return (
    <div className="auth-password">
      <Input {...props} disabled={disabled} type={visible ? 'text' : 'password'} />
      <Button
        className="auth-password-toggle"
        variant="ghost"
        disabled={disabled}
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        aria-controls={props.id}
        onClick={() => setVisible(!visible)}
        icon={<Icon size={19} />}
      />
    </div>
  )
}
