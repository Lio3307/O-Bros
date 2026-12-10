import type { Terminal } from '@xterm/xterm'
import { toast } from '../../state/toastStore'

export const COPY_SHORTCUT_HINT = 'Ctrl+Shift+C'

export function isCopyShortcut(event: KeyboardEvent): boolean {
  return event.type === 'keydown' && event.ctrlKey && event.shiftKey && !event.altKey && event.key.toLowerCase() === 'c'
}

export function copyTerminalSelection(terminal: Terminal): void {
  if (!terminal.hasSelection()) {
    return
  }
  void navigator.clipboard.writeText(terminal.getSelection()).then(
    () => terminal.focus(),
    () => toast.warning('Could not copy the selection.')
  )
}
