import { RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  EDITOR_SHORTCUT_ACTIONS,
  EDITOR_SHORTCUT_LABELS,
  findEditorShortcutProblem,
  type EditorShortcutAction,
  type EditorShortcutProblem
} from '../../../shared/editorShortcuts'
import {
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
import { Button } from '../../ui/Button'
import { SettingsPageLayout } from '../../ui/SettingsPageLayout'
import { SettingsSection } from '../../ui/SettingsSection'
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
  problemOf: (candidate: Shortcut) => string | null
  onChange: (shortcut: Shortcut) => void
  onReset: () => void
}

function ShortcutRow({ title, description, shortcut, problemOf, onChange, onReset }: ShortcutRowProps) {
  const setRecording = useShortcutsStore((state) => state.setRecording)
  const [isCapturing, setIsCapturing] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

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
      const found = problemOf(pressed)
      setProblem(found)
      if (found === null) {
        onChange(pressed)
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
      <div className="cell cell-account">
        <span className="account-label">{title}</span>
        <span className="muted">{problem ?? description}</span>
      </div>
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
      <Button variant="icon" title="Back to the default" onClick={onReset}>
        <RotateCcw size={14} />
      </Button>
    </div>
  )
}

function AppShortcutRow({ action }: { action: ShortcutAction }) {
  const shortcuts = useShortcutsStore((state) => state.shortcuts)
  const setShortcut = useShortcutsStore((state) => state.setShortcut)
  const resetShortcut = useShortcutsStore((state) => state.resetShortcut)
  const problem = (candidate: Shortcut) => {
    const found = findShortcutProblem(shortcuts, action, candidate)
    return found === null ? null : appProblemText(found)
  }
  return (
    <ShortcutRow
      {...SHORTCUT_LABELS[action]}
      shortcut={shortcuts[action]}
      problemOf={problem}
      onChange={(shortcut) => setShortcut(action, shortcut)}
      onReset={() => resetShortcut(action)}
    />
  )
}

function EditorShortcutRow({ action }: { action: EditorShortcutAction }) {
  const editorShortcuts = useShortcutsStore((state) => state.editorShortcuts)
  const setEditorShortcut = useShortcutsStore((state) => state.setEditorShortcut)
  const resetEditorShortcut = useShortcutsStore((state) => state.resetEditorShortcut)
  const problem = (candidate: Shortcut) => {
    const found = findEditorShortcutProblem(editorShortcuts, action, candidate)
    return found === null ? null : editorProblemText(found)
  }
  return (
    <ShortcutRow
      {...EDITOR_SHORTCUT_LABELS[action]}
      shortcut={editorShortcuts[action]}
      problemOf={problem}
      onChange={(shortcut) => setEditorShortcut(action, shortcut)}
      onReset={() => resetEditorShortcut(action)}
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
      <SettingsSection title="App" description="Work everywhere in O-BROS. They need Ctrl, Cmd or Alt, so normal typing in a terminal is never taken over.">
        <div className="table">
          {SHORTCUT_ACTIONS.map((action) => (
            <AppShortcutRow key={action} action={action} />
          ))}
        </div>
      </SettingsSection>
      <SettingsSection
        title="Code editor"
        description="Work while you type in a file, like in VS Code. Inside the editor they come first, so a key also used by the app, such as Ctrl+Shift+D, does the editor action there and the app action everywhere else."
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
