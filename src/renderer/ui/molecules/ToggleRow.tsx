import type { ReactNode } from 'react'
import { Switch } from '../atoms/Switch'
import { cn } from '../helpers/cn'
import './toggleRow.css'

interface ToggleRowProps {
  isOn: boolean
  onChange: (isOn: boolean) => void
  note?: ReactNode
  className?: string
  children: ReactNode
}

export function ToggleRow({ isOn, onChange, note, className, children }: ToggleRowProps) {
  return (
    <label className={cn('toggle-row', className)}>
      <Switch isOn={isOn} onChange={onChange} />
      <span>{children}</span>
      {note}
    </label>
  )
}
