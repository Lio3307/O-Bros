import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '../helpers/cn'

const CLOSE_MS = 200

interface CollapsibleProps {
  isOpen: boolean
  className?: string
  children: ReactNode
}

export function Collapsible({ isOpen, className, children }: CollapsibleProps) {
  const [isRendered, setIsRendered] = useState(isOpen)
  const [isShown, setIsShown] = useState(isOpen)

  useEffect(() => {
    if (!isOpen) {
      setIsShown(false)
      const timer = window.setTimeout(() => setIsRendered(false), CLOSE_MS)
      return () => window.clearTimeout(timer)
    }
    setIsRendered(true)
    let secondFrame = 0
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setIsShown(true))
    })
    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
    }
  }, [isOpen])

  if (!isRendered) {
    return null
  }
  return (
    <div className={cn('collapsible', isShown && 'collapsible-open')} aria-hidden={isShown ? undefined : true}>
      <div className={cn('collapsible-inner', className)}>{children}</div>
    </div>
  )
}
