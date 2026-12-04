import { useId } from 'react'
import type { Theme } from './useTheme'

const options = [
  ['light', 'Sáng'],
  ['dark', 'Tối'],
  ['system', 'Hệ thống']
] as const

export function ThemeToggle({
  value,
  onChange,
  idPrefix
}: {
  value: Theme
  onChange: (value: Theme) => void
  idPrefix?: string
}): React.JSX.Element {
  const generated = useId()
  const name = idPrefix ?? generated
  return (
    <fieldset className="ds-segments">
      <legend className="ds-visually-hidden">Giao diện</legend>
      {options.map(([theme, label]) => (
        <label key={theme}>
          <input
            className="ds-visually-hidden"
            type="radio"
            name={name}
            id={`${name}-${theme}`}
            checked={value === theme}
            onChange={() => onChange(theme)}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  )
}
