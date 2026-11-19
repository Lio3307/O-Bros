import { useEffect } from 'react'
import { isEditorShortcut } from '../../../shared/editorShortcuts'
import { findShortcutAction, shortcutFromEvent } from '../../../shared/shortcuts'
import { useShortcutsStore } from '../../state/shortcutsStore'
import { REPEATING_ACTIONS, SHORTCUT_ACTIONS } from './shortcutActions'

const EDITOR_SELECTOR = '.cm-editor'

function isForTheEditor(event: KeyboardEvent): boolean {
  const pressed = shortcutFromEvent(event)
  const isInEditor = event.target instanceof Element && event.target.closest(EDITOR_SELECTOR) !== null
  return isInEditor && pressed !== null && isEditorShortcut(useShortcutsStore.getState().editorShortcuts, pressed)
}

export function useWorkspaceShortcuts(): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      const { shortcuts, isRecording } = useShortcutsStore.getState()
      if (isRecording || isForTheEditor(event)) {
        return
      }
      const action = findShortcutAction(shortcuts, event)
      if (action === null) {
        return
      }
      const runs = !event.repeat || REPEATING_ACTIONS.includes(action)
      if (runs && SHORTCUT_ACTIONS[action]() === false) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [])
}
