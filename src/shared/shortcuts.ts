import { isRecord } from './isRecord'

export const SHORTCUT_ACTIONS = [
  'newTerminal',
  'splitRight',
  'splitDown',
  'closePane',
  'nextTab',
  'previousTab',
  'focusPaneLeft',
  'focusPaneRight',
  'focusPaneUp',
  'focusPaneDown',
  'showTerminals',
  'showProjects',
  'showHistory',
  'showChanges',
  'showActivity',
  'showSettings',
  'toggleSidebar',
  'toggleFilesPanel',
  'openCommandPalette'
] as const

export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number]

export interface Shortcut {
  mod: boolean
  shift: boolean
  alt: boolean
  key: string
}

export interface KeyEventLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
}

export type ShortcutMap = Record<ShortcutAction, Shortcut>

export const SHORTCUT_LABELS: Record<ShortcutAction, { title: string; description: string }> = {
  splitRight: { title: 'Split right', description: 'Splits the focused terminal into two side by side.' },
  splitDown: { title: 'Split down', description: 'Splits the focused terminal into two, one above the other.' },
  closePane: { title: 'Close pane', description: 'Closes the focused terminal pane.' },
  newTerminal: { title: 'New terminal', description: 'Opens a plain terminal in the selected folder.' },
  nextTab: { title: 'Next tab', description: 'Goes to the tab on the right, in the selected folder.' },
  previousTab: { title: 'Previous tab', description: 'Goes to the tab on the left, in the selected folder.' },
  focusPaneLeft: { title: 'Pane on the left', description: 'In a split tab, moves to the pane on the left.' },
  focusPaneRight: { title: 'Pane on the right', description: 'In a split tab, moves to the pane on the right.' },
  focusPaneUp: { title: 'Pane above', description: 'In a split tab, moves to the pane above.' },
  focusPaneDown: { title: 'Pane below', description: 'In a split tab, moves to the pane below.' },
  showTerminals: { title: 'All open terminals', description: 'Lists every open terminal in every folder, to search and jump to one.' },
  showProjects: { title: 'Go to Projects', description: 'Shows your folders and terminals.' },
  showHistory: { title: 'Go to History', description: 'Shows your saved conversations.' },
  showChanges: { title: 'Go to Changes', description: 'Shows the git changes of the selected folder.' },
  showActivity: { title: 'Go to Activity', description: 'Shows what your agents are doing.' },
  showSettings: { title: 'Go to Settings', description: 'Opens Settings.' },
  toggleSidebar: { title: 'Show or hide the left side panel', description: 'Shows or hides the bar on the left and its panel.' },
  toggleFilesPanel: { title: 'Show or hide the files panel', description: 'Shows or hides the files panel on the right.' },
  openCommandPalette: { title: 'Command palette', description: 'Opens the list of every command, to search and run.' }
}

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  splitRight: { mod: true, shift: true, alt: false, key: 'd' },
  splitDown: { mod: true, shift: true, alt: false, key: 'e' },
  closePane: { mod: true, shift: true, alt: false, key: 'w' },
  newTerminal: { mod: true, shift: true, alt: false, key: 't' },
  nextTab: { mod: true, shift: false, alt: false, key: 'tab' },
  previousTab: { mod: true, shift: true, alt: false, key: 'tab' },
  focusPaneLeft: { mod: false, shift: false, alt: true, key: 'arrowleft' },
  focusPaneRight: { mod: false, shift: false, alt: true, key: 'arrowright' },
  focusPaneUp: { mod: false, shift: false, alt: true, key: 'arrowup' },
  focusPaneDown: { mod: false, shift: false, alt: true, key: 'arrowdown' },
  showTerminals: { mod: true, shift: true, alt: false, key: 'l' },
  showProjects: { mod: true, shift: false, alt: false, key: '1' },
  showHistory: { mod: true, shift: false, alt: false, key: '2' },
  showChanges: { mod: true, shift: false, alt: false, key: '3' },
  showActivity: { mod: true, shift: false, alt: false, key: '4' },
  showSettings: { mod: true, shift: false, alt: false, key: ',' },
  toggleSidebar: { mod: true, shift: true, alt: false, key: 'b' },
  toggleFilesPanel: { mod: true, shift: false, alt: true, key: 'b' },
  openCommandPalette: { mod: true, shift: true, alt: false, key: 'p' }
}

const RESERVED_SHORTCUTS: Shortcut[] = ['p', 'f', 's', 'c', 'v', 'x', 'a', 'z', 'y'].map((key) => ({
  mod: true,
  shift: false,
  alt: false,
  key
}))

const MODIFIER_KEYS = ['control', 'shift', 'alt', 'meta', 'altgraph', 'os']

const KEY_NAMES: Record<string, string> = {
  arrowleft: 'Left',
  arrowright: 'Right',
  arrowup: 'Up',
  arrowdown: 'Down',
  tab: 'Tab',
  ' ': 'Space',
  '\\': '\\'
}

export function isModifierKey(key: string): boolean {
  return MODIFIER_KEYS.includes(key.toLowerCase())
}

export function shortcutFromEvent(event: KeyEventLike): Shortcut | null {
  if (isModifierKey(event.key)) {
    return null
  }
  return {
    mod: event.ctrlKey || event.metaKey,
    shift: event.shiftKey,
    alt: event.altKey,
    key: event.key.toLowerCase()
  }
}

export function sameShortcut(first: Shortcut, second: Shortcut): boolean {
  return first.mod === second.mod && first.shift === second.shift && first.alt === second.alt && first.key === second.key
}

export function hasCommandModifier(shortcut: Shortcut): boolean {
  return shortcut.mod || shortcut.alt
}

export function findShortcutAction(shortcuts: ShortcutMap, event: KeyEventLike): ShortcutAction | null {
  const pressed = shortcutFromEvent(event)
  if (pressed === null) {
    return null
  }
  return SHORTCUT_ACTIONS.find((action) => sameShortcut(shortcuts[action], pressed)) ?? null
}

export type ShortcutProblem = 'needs-modifier' | 'reserved' | { usedBy: ShortcutAction }

export function findShortcutProblem(
  shortcuts: ShortcutMap,
  action: ShortcutAction,
  candidate: Shortcut
): ShortcutProblem | null {
  if (!hasCommandModifier(candidate)) {
    return 'needs-modifier'
  }
  if (RESERVED_SHORTCUTS.some((reserved) => sameShortcut(reserved, candidate))) {
    return 'reserved'
  }
  const usedBy = SHORTCUT_ACTIONS.find(
    (other) => other !== action && sameShortcut(shortcuts[other], candidate)
  )
  return usedBy === undefined ? null : { usedBy }
}

const NOT_SET: Shortcut = { mod: false, shift: false, alt: false, key: '' }

export function isShortcutSet(shortcut: Shortcut): boolean {
  return shortcut.key !== ''
}

export function formatShortcut(shortcut: Shortcut, isMac: boolean): string {
  if (!isShortcutSet(shortcut)) {
    return 'Not set'
  }
  const parts: string[] = []
  if (shortcut.mod) {
    parts.push(isMac ? 'Cmd' : 'Ctrl')
  }
  if (shortcut.alt) {
    parts.push(isMac ? 'Option' : 'Alt')
  }
  if (shortcut.shift) {
    parts.push('Shift')
  }
  const named = KEY_NAMES[shortcut.key]
  parts.push(named ?? (shortcut.key.length === 1 ? shortcut.key.toUpperCase() : shortcut.key))
  return parts.join('+')
}

export function isShortcut(value: unknown): value is Shortcut {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.mod === 'boolean' &&
    typeof candidate.shift === 'boolean' &&
    typeof candidate.alt === 'boolean' &&
    typeof candidate.key === 'string' &&
    candidate.key !== ''
  )
}

export function parseShortcutMap<Action extends string>(
  raw: string | null,
  actions: readonly Action[],
  defaults: Record<Action, Shortcut>,
  isAllowed: (shortcut: Shortcut) => boolean
): Record<Action, Shortcut> {
  const shortcuts = { ...defaults }
  if (raw === null) {
    return shortcuts
  }
  try {
    const saved: unknown = JSON.parse(raw)
    if (!isRecord(saved)) {
      return shortcuts
    }
    const chosen: Shortcut[] = []
    const left: Action[] = []
    for (const action of actions) {
      const candidate = saved[action]
      if (isShortcut(candidate) && isAllowed(candidate)) {
        shortcuts[action] = candidate
        chosen.push(candidate)
      } else {
        left.push(action)
      }
    }
    for (const action of left) {
      if (chosen.some((shortcut) => sameShortcut(shortcut, defaults[action]))) {
        shortcuts[action] = NOT_SET
      }
    }
    return shortcuts
  } catch {
    return shortcuts
  }
}

export function parseShortcuts(raw: string | null): ShortcutMap {
  return parseShortcutMap(raw, SHORTCUT_ACTIONS, DEFAULT_SHORTCUTS, hasCommandModifier)
}
