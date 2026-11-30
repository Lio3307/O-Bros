import {
  addCursorAbove,
  addCursorBelow,
  copyLineDown,
  copyLineUp,
  deleteLine,
  moveLineDown,
  moveLineUp,
  selectLine,
  toggleComment
} from '@codemirror/commands'
import { findReferences, jumpToDefinition, renameSymbol } from '@codemirror/lsp-client'
import { gotoLine, openSearchPanel, selectNextOccurrence } from '@codemirror/search'
import { Compartment, Prec, type Extension } from '@codemirror/state'
import { keymap, type Command, type KeyBinding } from '@codemirror/view'
import { codeMirrorKeyOf, EDITOR_SHORTCUT_ACTIONS, type EditorShortcutAction, type EditorShortcutMap } from '../../../shared/editorShortcuts'
import { isShortcutSet } from '../../../shared/shortcuts'
import { selectAllOccurrences } from './selectAllOccurrences'

const EDITOR_COMMANDS: Record<EditorShortcutAction, Command> = {
  selectAllOccurrences,
  selectNextOccurrence,
  renameSymbol: (view) => renameSymbol(view) || selectAllOccurrences(view),
  findInFile: openSearchPanel,
  goToLine: gotoLine,
  goToDefinition: jumpToDefinition,
  findReferences,
  selectLine,
  toggleComment,
  deleteLine,
  moveLineUp,
  moveLineDown,
  copyLineUp,
  copyLineDown,
  addCursorAbove,
  addCursorBelow
}

const CHOSEN_BY_USER = new Set<unknown>([...Object.values(EDITOR_COMMANDS), renameSymbol])

export const editorShortcutsCompartment = new Compartment()

export function withoutUserChosenKeys(bindings: readonly KeyBinding[]): KeyBinding[] {
  return bindings.filter((binding) => !CHOSEN_BY_USER.has(binding.run))
}

export function editorShortcutsExtension(shortcuts: EditorShortcutMap): Extension {
  const bindings = EDITOR_SHORTCUT_ACTIONS.filter((action) => isShortcutSet(shortcuts[action])).map((action) => ({
    key: codeMirrorKeyOf(shortcuts[action]),
    run: EDITOR_COMMANDS[action],
    preventDefault: true
  }))
  return Prec.high(keymap.of(bindings))
}
