import type { ReactNode } from 'react'
import { cn } from '../helpers/cn'
import './rowText.css'

interface RowTextProps {
  title?: ReactNode
  className?: string
  children?: ReactNode
}

export function RowText({ title, className, children }: RowTextProps) {
  return (
    <div className={cn('row-text', className)}>
      {title !== undefined && <span className="row-text-title">{title}</span>}
      {children}
    </div>
  )
}
