import { capitalize } from './capitalize'
import { hasCommandModifier, parseShortcutMap, sameShortcut, type Shortcut } from './shortcuts'

export const EDITOR_SHORTCUT_ACTIONS = [
  'selectAllOccurrences',
  'selectNextOccurrence',
  'renameSymbol',
  'findInFile',
  'goToLine',
  'goToDefinition',
  'findReferences',
  'selectLine',
  'toggleComment',
  'deleteLine',
  'moveLineUp',
  'moveLineDown',
  'copyLineUp',
  'copyLineDown',
  'addCursorAbove',
  'addCursorBelow'
] as const

export type EditorShortcutAction = (typeof EDITOR_SHORTCUT_ACTIONS)[number]

export type EditorShortcutMap = Record<EditorShortcutAction, Shortcut>

export const EDITOR_SHORTCUT_LABELS: Record<EditorShortcutAction, { title: string; description: string }> = {
  selectAllOccurrences: { title: 'Select every match', description: 'Selects every place the word under the cursor appears in the file, so you can change them all at once.' },
  selectNextOccurrence: { title: 'Add the next match', description: 'Adds the next place the selected word appears to the selection. Press again for the one after.' },
  renameSymbol: {
    title: 'Rename',
    description: 'Renames the variable or function everywhere it is used, when a language server runs for the file. Otherwise selects every match in the file.'
  },
  findInFile: { title: 'Find and replace', description: 'Opens the search bar of the file, with replace.' },
  goToLine: { title: 'Go to line', description: 'Jumps to a line number.' },
  goToDefinition: { title: 'Go to definition', description: 'Opens where the name under the cursor is defined. Needs a language server.' },
  findReferences: { title: 'Find all uses', description: 'Lists every place the name under the cursor is used. Needs a language server.' },
  selectLine: { title: 'Select line', description: 'Selects the whole line. Press again to add the next line.' },
  toggleComment: { title: 'Comment line', description: 'Turns the selected lines into comments, or back.' },
  deleteLine: { title: 'Delete line', description: 'Deletes the selected lines.' },
  moveLineUp: { title: 'Move line up', description: 'Moves the selected lines one line up.' },
  moveLineDown: { title: 'Move line down', description: 'Moves the selected lines one line down.' },
  copyLineUp: { title: 'Copy line up', description: 'Copies the selected lines above themselves.' },
  copyLineDown: { title: 'Copy line down', description: 'Copies the selected lines below themselves.' },
  addCursorAbove: { title: 'Add cursor above', description: 'Adds a cursor on the line above, to type on several lines at once.' },
  addCursorBelow: { title: 'Add cursor below', description: 'Adds a cursor on the line below, to type on several lines at once.' }
}

const press = (key: string, modifiers: Partial<Omit<Shortcut, 'key'>> = {}): Shortcut => ({ mod: false, shift: false, alt: false, ...modifiers, key })

export const DEFAULT_EDITOR_SHORTCUTS: EditorShortcutMap = {
  selectAllOccurrences: press('d', { mod: true, shift: true }),
  selectNextOccurrence: press('d', { mod: true }),
  renameSymbol: press('f2'),
  findInFile: press('f', { mod: true }),
  goToLine: press('g', { mod: true }),
  goToDefinition: press('f12'),
  findReferences: press('f12', { shift: true }),
  selectLine: press('l', { mod: true }),
  toggleComment: press('/', { mod: true }),
  deleteLine: press('k', { mod: true, shift: true }),
  moveLineUp: press('arrowup', { alt: true }),
  moveLineDown: press('arrowdown', { alt: true }),
  copyLineUp: press('arrowup', { alt: true, shift: true }),
  copyLineDown: press('arrowdown', { alt: true, shift: true }),
  addCursorAbove: press('arrowup', { mod: true, alt: true }),
  addCursorBelow: press('arrowdown', { mod: true, alt: true })
}

const RESERVED_EDITOR_KEYS = ['c', 'v', 'x', 'z', 'y', 'a', 's']

const CODEMIRROR_KEY_NAMES: Record<string, string> = {
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  ' ': 'Space'
}

function isFunctionKey(key: string): boolean {
  return key.length > 1 && key.startsWith('f') && !Number.isNaN(Number(key.slice(1)))
}

function isAllowedInEditor(shortcut: Shortcut): boolean {
  return hasCommandModifier(shortcut) || isFunctionKey(shortcut.key)
}

export type EditorShortcutProblem = 'needs-modifier' | 'reserved' | 'types-character' | { usedBy: EditorShortcutAction }

function typesCharacter(shortcut: Shortcut): boolean {
  return shortcut.mod && shortcut.alt && shortcut.key.length === 1
}

export function findEditorShortcutProblem(
  shortcuts: EditorShortcutMap,
  action: EditorShortcutAction,
  candidate: Shortcut
): EditorShortcutProblem | null {
  if (!isAllowedInEditor(candidate)) {
    return 'needs-modifier'
  }
  if (candidate.mod && !candidate.shift && !candidate.alt && RESERVED_EDITOR_KEYS.includes(candidate.key)) {
    return 'reserved'
  }
  if (typesCharacter(candidate)) {
    return 'types-character'
  }
  const usedBy = EDITOR_SHORTCUT_ACTIONS.find((other) => other !== action && sameShortcut(shortcuts[other], candidate))
  return usedBy === undefined ? null : { usedBy }
}

export function parseEditorShortcuts(raw: string | null): EditorShortcutMap {
  return parseShortcutMap(raw, EDITOR_SHORTCUT_ACTIONS, DEFAULT_EDITOR_SHORTCUTS, (shortcut) => isAllowedInEditor(shortcut) && !typesCharacter(shortcut))
}

export function codeMirrorKeyOf(shortcut: Shortcut): string {
  const keyName = CODEMIRROR_KEY_NAMES[shortcut.key] ?? (shortcut.key.length === 1 ? shortcut.key : capitalize(shortcut.key))
  const modifiers = [shortcut.mod ? 'Mod-' : '', shortcut.alt ? 'Alt-' : '', shortcut.shift ? 'Shift-' : '']
  return modifiers.join('') + keyName
}

export function isEditorShortcut(shortcuts: EditorShortcutMap, pressed: Shortcut): boolean {
  return EDITOR_SHORTCUT_ACTIONS.some((action) => sameShortcut(shortcuts[action], pressed))
}
