import { describe, expect, it } from 'vitest'
import { codeMirrorKeyOf, DEFAULT_EDITOR_SHORTCUTS, findEditorShortcutProblem, parseEditorShortcuts } from './editorShortcuts'

const press = (key: string, mod = false, shift = false, alt = false) => ({ key, mod, shift, alt })

describe('editor shortcuts', () => {
  it('writes shortcuts the way the editor reads them', () => {
    expect(codeMirrorKeyOf(DEFAULT_EDITOR_SHORTCUTS.selectAllOccurrences)).toBe('Mod-Shift-d')
    expect(codeMirrorKeyOf(DEFAULT_EDITOR_SHORTCUTS.findReferences)).toBe('Shift-F12')
    expect(codeMirrorKeyOf(DEFAULT_EDITOR_SHORTCUTS.copyLineDown)).toBe('Alt-Shift-ArrowDown')
    expect(codeMirrorKeyOf(DEFAULT_EDITOR_SHORTCUTS.toggleComment)).toBe('Mod-/')
  })

  it('allows function keys alone but not plain letters', () => {
    expect(findEditorShortcutProblem(DEFAULT_EDITOR_SHORTCUTS, 'goToLine', press('f7'))).toBeNull()
    expect(findEditorShortcutProblem(DEFAULT_EDITOR_SHORTCUTS, 'goToLine', press('g'))).toBe('needs-modifier')
    expect(findEditorShortcutProblem(DEFAULT_EDITOR_SHORTCUTS, 'goToLine', press('f'))).toBe('needs-modifier')
  })

  it('keeps copy, paste, undo and save, and refuses a key another editor action uses', () => {
    expect(findEditorShortcutProblem(DEFAULT_EDITOR_SHORTCUTS, 'goToLine', press('c', true))).toBe('reserved')
    expect(findEditorShortcutProblem(DEFAULT_EDITOR_SHORTCUTS, 'goToLine', press('d', true))).toEqual({ usedBy: 'selectNextOccurrence' })
    expect(findEditorShortcutProblem(DEFAULT_EDITOR_SHORTCUTS, 'goToLine', press('m', true, false, true))).toBe('types-character')
  })

  it('keeps saved shortcuts and drops the ones that are not allowed', () => {
    const saved = JSON.stringify({ goToLine: press('j', true), selectLine: press('q') })
    const shortcuts = parseEditorShortcuts(saved)
    expect(shortcuts.goToLine).toEqual(press('j', true))
    expect(shortcuts.selectLine).toEqual(DEFAULT_EDITOR_SHORTCUTS.selectLine)
  })
})
