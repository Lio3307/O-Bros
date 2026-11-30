import { create } from 'zustand'
import {
  DEFAULT_EDITOR_SHORTCUTS,
  parseEditorShortcuts,
  type EditorShortcutAction,
  type EditorShortcutMap
} from '../../shared/editorShortcuts'
import {
  DEFAULT_SHORTCUTS,
  formatShortcut,
  parseShortcuts,
  type Shortcut,
  type ShortcutAction,
  type ShortcutMap
} from '../../shared/shortcuts'
import { readStored, writeStoredJson } from './browserStorage'

const STORAGE_KEY = 'o-bros.shortcuts'
const EDITOR_STORAGE_KEY = 'o-bros.editorShortcuts'

interface ShortcutsState {
  shortcuts: ShortcutMap
  editorShortcuts: EditorShortcutMap
  isRecording: boolean
  setShortcut: (action: ShortcutAction, shortcut: Shortcut) => void
  setEditorShortcut: (action: EditorShortcutAction, shortcut: Shortcut) => void
  resetAll: () => void
  setRecording: (isRecording: boolean) => void
}

function save(shortcuts: ShortcutMap): ShortcutMap {
  writeStoredJson(STORAGE_KEY, shortcuts)
  return shortcuts
}

function saveEditor(editorShortcuts: EditorShortcutMap): EditorShortcutMap {
  writeStoredJson(EDITOR_STORAGE_KEY, editorShortcuts)
  return editorShortcuts
}

export const useShortcutsStore = create<ShortcutsState>()((set, get) => ({
  shortcuts: parseShortcuts(readStored(STORAGE_KEY)),
  editorShortcuts: parseEditorShortcuts(readStored(EDITOR_STORAGE_KEY)),
  isRecording: false,

  setShortcut: (action, shortcut) => set({ shortcuts: save({ ...get().shortcuts, [action]: shortcut }) }),

  setEditorShortcut: (action, shortcut) => set({ editorShortcuts: saveEditor({ ...get().editorShortcuts, [action]: shortcut }) }),

  resetAll: () => set({ shortcuts: save({ ...DEFAULT_SHORTCUTS }), editorShortcuts: saveEditor({ ...DEFAULT_EDITOR_SHORTCUTS }) }),

  setRecording: (isRecording) => set({ isRecording })
}))

export function isMacPlatform(): boolean {
  return navigator.platform.toLowerCase().includes('mac')
}

export function useShortcutLabel(action: ShortcutAction): string {
  const shortcut = useShortcutsStore((state) => state.shortcuts[action])
  return formatShortcut(shortcut, isMacPlatform())
}
