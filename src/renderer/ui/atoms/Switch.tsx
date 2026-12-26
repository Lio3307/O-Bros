import type { InputHTMLAttributes } from 'react'

interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role' | 'checked' | 'onChange'> {
  isOn: boolean
  onChange: (isOn: boolean) => void
}

export function Switch({ isOn, onChange, ...rest }: SwitchProps) {
  return <input type="checkbox" role="switch" checked={isOn} onChange={(event) => onChange(event.target.checked)} {...rest} />
}
