import { useId, type ComponentPropsWithRef, type ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type Size = 'sm' | 'md' | 'lg'

export function LoadingSpinner({
  size = 'md',
  label = 'Đang tải'
}: {
  size?: Size
  label?: string
}): React.JSX.Element {
  return (
    <span className="ds-loading" role="status">
      <span className="ds-spinner" data-size={size} aria-hidden="true" />
      <span className="ds-visually-hidden">{label}</span>
    </span>
  )
}

type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: ButtonVariant
  size?: Size
  icon?: ReactNode
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  children,
  type = 'button',
  className = '',
  ...props
}: ButtonProps): React.JSX.Element {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`ds-button ${className}`}
      data-variant={variant}
      data-size={size}
    >
      {loading ? <LoadingSpinner size="sm" /> : icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </button>
  )
}

type FieldProps = {
  label: string
  hint?: string
  error?: string
}

function Field({
  label,
  hint,
  error,
  id,
  required,
  children
}: FieldProps & {
  id: string
  required?: boolean
  children: ReactNode
}): React.JSX.Element {
  return (
    <div className="ds-field">
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && (
        <span id={`${id}-hint`} className="ds-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="ds-field-error">
          {error}
        </span>
      )}
    </div>
  )
}

function describedBy(
  id: string,
  hint?: string,
  error?: string,
  extra?: string
): string | undefined {
  return (
    [extra, hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  )
}

export type InputProps = Omit<ComponentPropsWithRef<'input'>, 'prefix'> &
  FieldProps & {
    prefix?: ReactNode
    suffix?: ReactNode
  }

export function Input({
  id,
  label,
  hint,
  error,
  prefix,
  suffix,
  required,
  'aria-describedby': description,
  'aria-invalid': invalid,
  ...props
}: InputProps): React.JSX.Element {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required}>
      <span className="ds-input-wrap">
        {prefix && (
          <span className="ds-input-affix" aria-hidden="true">
            {prefix}
          </span>
        )}
        <input
          {...props}
          id={fieldId}
          required={required}
          aria-invalid={error ? true : invalid}
          aria-describedby={describedBy(fieldId, hint, error, description)}
        />
        {suffix && (
          <span className="ds-input-affix" aria-hidden="true">
            {suffix}
          </span>
        )}
      </span>
    </Field>
  )
}

type SelectProps = Omit<ComponentPropsWithRef<'select'>, 'children'> &
  FieldProps & {
    options: ReadonlyArray<{ value: string; label: string; disabled?: boolean }>
    placeholder?: string
  }

export function Select({
  id,
  label,
  hint,
  error,
  options,
  placeholder,
  required,
  value,
  defaultValue,
  'aria-describedby': description,
  'aria-invalid': invalid,
  ...props
}: SelectProps): React.JSX.Element {
  const generated = useId()
  const fieldId = id ?? generated
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={required}>
      <select
        {...props}
        id={fieldId}
        required={required}
        value={value}
        defaultValue={
          value === undefined ? (defaultValue ?? (placeholder ? '' : undefined)) : undefined
        }
        aria-invalid={error ? true : invalid}
        aria-describedby={describedBy(fieldId, hint, error, description)}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map(({ value, label, disabled }) => (
          <option key={value} value={value} disabled={disabled}>
            {label}
          </option>
        ))}
      </select>
    </Field>
  )
}
