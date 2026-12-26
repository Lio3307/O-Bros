import { useCallback, useState, type MouseEvent } from 'react'
import { PopupMenu, type PopupMenuItem } from './PopupMenu'

const GAP_BELOW_ANCHOR = 4

interface OpenPopupMenu {
  x: number
  y: number
  items: PopupMenuItem[]
  anchor?: Element
}

export type ShowMenuAtPointer = (event: MouseEvent, items: PopupMenuItem[]) => void

export function usePopupMenu() {
  const [openMenu, setOpenMenu] = useState<OpenPopupMenu | null>(null)
  const closeMenu = useCallback(() => setOpenMenu(null), [])

  const showAtPointer = useCallback<ShowMenuAtPointer>((event, items) => {
    event.preventDefault()
    setOpenMenu({ x: event.clientX, y: event.clientY, items })
  }, [])

  const showBelow = useCallback((anchor: Element, items: PopupMenuItem[]) => {
    const bounds = anchor.getBoundingClientRect()
    setOpenMenu({ x: bounds.left, y: bounds.bottom + GAP_BELOW_ANCHOR, anchor, items })
  }, [])

  const menu = openMenu !== null && <PopupMenu {...openMenu} onClose={closeMenu} />
  return { menu, isMenuOpen: openMenu !== null, showAtPointer, showBelow }
}
