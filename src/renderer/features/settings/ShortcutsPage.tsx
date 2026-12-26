import { RowText } from '../../ui/molecules/RowText'
import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  DEFAULT_EDITOR_SHORTCUTS,
  EDITOR_SHORTCUT_ACTIONS,
  EDITOR_SHORTCUT_LABELS,
  findEditorShortcutProblem,
  type EditorShortcutAction,
  type EditorShortcutProblem
} from '../../../shared/editorShortcuts'
import {
  DEFAULT_SHORTCUTS,
  findShortcutProblem,
  formatShortcut,
  SHORTCUT_ACTIONS,
  SHORTCUT_LABELS,
  shortcutFromEvent,
  type Shortcut,
  type ShortcutAction,
  type ShortcutProblem
} from '../../../shared/shortcuts'
import { isMacPlatform, useShortcutsStore } from '../../state/shortcutsStore'
import { Button } from '../../ui/atoms/Button'
import { SettingsPageLayout } from '../../ui/molecules/SettingsPageLayout'
import { SettingsSection } from '../../ui/molecules/SettingsSection'
import './settings.css'
import './settingsControls.css'

function appProblemText(problem: ShortcutProblem): string {
  if (problem === 'needs-modifier') {
    return 'Use Ctrl, Cmd or Alt together with a key, so typing in a terminal is not affected.'
  }
  if (problem === 'reserved') {
    return 'That shortcut is already used for copy, paste, save, search or quick open.'
  }
  return `That shortcut is already used for "${SHORTCUT_LABELS[problem.usedBy].title}".`
}

function editorProblemText(problem: EditorShortcutProblem): string {
  if (problem === 'needs-modifier') {
    return 'Use Ctrl, Cmd or Alt together with a key, or a function key such as F2, so typing in the editor is not affected.'
  }
  if (problem === 'reserved') {
    return 'That shortcut is already used for copy, paste, cut, undo, redo, select all or save.'
  }
  if (problem === 'types-character') {
    return 'Ctrl+Alt with a letter or symbol types special characters on many keyboards (AltGr), so the editor cannot use it. Try Ctrl+Shift or Alt instead.'
  }
  return `That shortcut is already used for "${EDITOR_SHORTCUT_LABELS[problem.usedBy].title}".`
}

interface ShortcutRowProps {
  title: string
  description: string
  shortcut: Shortcut
  defaultShortcut: Shortcut
  problemOf: (candidate: Shortcut) => string | null
  onChange: (shortcut: Shortcut) => void
}

function ShortcutRow({ title, description, shortcut, defaultShortcut, problemOf, onChange }: ShortcutRowProps) {
  const setRecording = useShortcutsStore((state) => state.setRecording)
  const [isCapturing, setIsCapturing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  function choose(candidate: Shortcut): boolean {
    const found = problemOf(candidate)
    setProblem(found)
    if (found === null) {
      onChange(candidate)
    }
    return found === null
  }

  useEffect(() => {
    if (!isCapturing) {
      return
    }
    setRecording(true)

    function capture(event: KeyboardEvent): void {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setIsCapturing(false)
        return
      }
      const pressed = shortcutFromEvent(event)
      if (pressed === null) {
        return
      }
      if (choose(pressed)) {
        setIsCapturing(false)
      }
    }

    window.addEventListener('keydown', capture, true)
    return () => {
      window.removeEventListener('keydown', capture, true)
      setRecording(false)
    }
  }, [isCapturing, problemOf, onChange, setRecording])

  return (
    <div className="table-row">
      <RowText title={title}>
        <span className="muted">{problem ?? description}</span>
      </RowText>
      <Button
        variant="outline"
        className="shortcut-key"
        onClick={() => {
          setProblem(null)
          setIsCapturing(!isCapturing)
        }}
      >
        {isCapturing ? 'Press the keys… (Esc cancels)' : formatShortcut(shortcut, isMacPlatform())}
      </Button>
      <Button variant="icon" title="Back to the default" onClick={() => void choose(defaultShortcut)}>
        <RotateCcw size={14} />
      </Button>
    </div>
  )
}

function AppShortcutRow({ action }: { action: ShortcutAction }) {
  const shortcuts = useShortcutsStore((state) => state.shortcuts)
  const setShortcut = useShortcutsStore((state) => state.setShortcut)
  const problem = (candidate: Shortcut) => {
    const found = findShortcutProblem(shortcuts, action, candidate)
    return found === null ? null : appProblemText(found)
  }
  return (
    <ShortcutRow
      {...SHORTCUT_LABELS[action]}
      shortcut={shortcuts[action]}
      defaultShortcut={DEFAULT_SHORTCUTS[action]}
      problemOf={problem}
      onChange={(shortcut) => setShortcut(action, shortcut)}
    />
  )
}

function EditorShortcutRow({ action }: { action: EditorShortcutAction }) {
  const editorShortcuts = useShortcutsStore((state) => state.editorShortcuts)
  const setEditorShortcut = useShortcutsStore((state) => state.setEditorShortcut)
  const problem = (candidate: Shortcut) => {
    const found = findEditorShortcutProblem(editorShortcuts, action, candidate)
    return found === null ? null : editorProblemText(found)
  }
  return (
    <ShortcutRow
      {...EDITOR_SHORTCUT_LABELS[action]}
      shortcut={editorShortcuts[action]}
      defaultShortcut={DEFAULT_EDITOR_SHORTCUTS[action]}
      problemOf={problem}
      onChange={(shortcut) => setEditorShortcut(action, shortcut)}
    />
  )
}

export function ShortcutsPage() {
  const resetAll = useShortcutsStore((state) => state.resetAll)

  return (
    <SettingsPageLayout
      title="Shortcuts"
      description="Click a shortcut, then press the keys you want."
      actions={
        <Button variant="outline" onClick={resetAll}>
          <RotateCcw size={14} /> Reset all
        </Button>
      }
    >
      <SettingsSection title="App" description="Work everywhere. Each one needs Ctrl, Cmd or Alt.">
        <div className="table">
          {SHORTCUT_ACTIONS.map((action) => (
            <AppShortcutRow key={action} action={action} />
          ))}
        </div>
      </SettingsSection>
      <SettingsSection
        title="Code editor"
        description="Work while you type in a file. They win over an app shortcut with the same keys."
      >
        <div className="table">
          {EDITOR_SHORTCUT_ACTIONS.map((action) => (
            <EditorShortcutRow key={action} action={action} />
          ))}
        </div>
      </SettingsSection>
    </SettingsPageLayout>
  )
}
