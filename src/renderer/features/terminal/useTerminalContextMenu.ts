import { usePopupMenu } from '../../ui/molecules/usePopupMenu'
import type { Terminal } from '@xterm/xterm'
import type { MouseEvent, RefObject } from 'react'
import { useShortcutLabel } from '../../state/shortcutsStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { findTabOfPane } from './goToPane'
import { terminalMenuItems } from './terminalContextMenu'

const RIGHT_BUTTON = 2

export function useTerminalContextMenu(terminalRef: RefObject<Terminal | null>, paneId: string) {
  const { menu, showAtPointer } = usePopupMenu()
  const splitRightHint = useShortcutLabel('splitRight')
  const splitDownHint = useShortcutLabel('splitDown')

  function keepRightButtonFromTerminal(event: MouseEvent): void {
    if (event.button === RIGHT_BUTTON) {
      event.stopPropagation()
    }
  }

  function openContextMenu(event: MouseEvent): void {
    event.preventDefault()
    event.stopPropagation()
    const terminal = terminalRef.current
    const tab = findTabOfPane(paneId)
    if (terminal === null || tab === null) {
      return
    }
    useWorkspaceStore.getState().focusPane(tab.id, paneId)
    showAtPointer(event, terminalMenuItems({ terminal, tab, paneId, splitRightHint, splitDownHint }))
  }

  const menuHandlers = {
    onMouseDownCapture: keepRightButtonFromTerminal,
    onMouseUpCapture: keepRightButtonFromTerminal,
    onContextMenuCapture: openContextMenu
  }

  return { menu, menuHandlers }
}
