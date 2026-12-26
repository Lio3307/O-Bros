import { clamp } from '../../../shared/clamp'
import { EditorView } from '@codemirror/view'
import { useEffect, useRef, useState } from 'react'
import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { lastPathSegment } from '../../../shared/paths'
import { useActiveColorTheme } from '../../state/colorThemeStore'
import { useEditorNavigationStore } from '../../state/editorNavigationStore'
import { useEditorSettingsStore } from '../../state/editorSettingsStore'
import { useMissingFilesStore } from '../../state/missingFilesStore'
import { useShortcutsStore } from '../../state/shortcutsStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { Button } from '../../ui/atoms/Button'
import { LoadingText } from '../../ui/molecules/LoadingText'
import { Notice } from '../../ui/molecules/Notice'
import { followDiskChanges, showDiskText } from './diskSync'
import { cursorCompartment, cursorExtension } from './editorCursor'
import { isFileModified, saveFile, saveMissingFileAgain } from './editorFileActions'
import { getSavedEditorState, saveEditorState } from './editorSessions'
import { editorShortcutsCompartment, editorShortcutsExtension } from './editorShortcuts'
import { buildEditorState, currentColorThemeExtension, currentSettingsEffects, enabledLanguageFor } from './editorStateBuilder'
import { colorThemeCompartment } from './editorTheme'
import type { LanguageDefinition } from './languageRegistry'
import { lintNow } from './lintExtension'
import { attachLanguageServer, detachLanguageServer, prepareLanguageServer, type PreparedServer } from './languageServer/languageServerSupport'
import { connectVimFileActions, vimCompartment, vimExtension } from './vimMode'
import './editor.css'

interface CodeEditorProps {
  tabId: string
  filePath: string
}

function revealPendingTarget(view: EditorView, filePath: string): void {
  const { target, consume } = useEditorNavigationStore.getState()
  if (target === null || target.path !== filePath) {
    return
  }
  const line = view.state.doc.line(clamp(target.line, 1, view.state.doc.lines))
  const position = Math.min(line.from + Math.max(target.column - 1, 0), line.to)
  view.dispatch({ selection: { anchor: position }, scrollIntoView: true })
  view.focus()
  consume()
}

export function CodeEditor({ tabId, filePath }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const target = useEditorNavigationStore((state) => state.target)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isOpening, setIsOpening] = useState(true)
  const [diskText, setDiskText] = useState<string | null>(null)
  const isMissing = useMissingFilesStore((state) => state.paths.includes(filePath))
  const colorTheme = useActiveColorTheme()
  const isVimMode = useEditorSettingsStore((state) => state.vimMode)
  const editorShortcuts = useShortcutsStore((state) => state.editorShortcuts)
  const cursorShape = useEditorSettingsStore((state) => state.cursorShape)
  const cursorColor = useEditorSettingsStore((state) => state.cursorColor)
  const cursorBlinks = useEditorSettingsStore((state) => state.cursorBlinks)
  const cursorGlides = useEditorSettingsStore((state) => state.cursorGlides)

  function saveAgain(): void {
    if (viewRef.current !== null) {
      void saveMissingFileAgain(viewRef.current, tabId, filePath)
    }
  }

  function reloadFromDisk(): void {
    if (viewRef.current !== null && diskText !== null) {
      showDiskText(viewRef.current, diskText)
      useWorkspaceStore.getState().setFileModified(tabId, false)
    }
    setDiskText(null)
  }

  useEffect(() => {
    viewRef.current?.dispatch({ effects: colorThemeCompartment.reconfigure(currentColorThemeExtension()) })
  }, [colorTheme])

  useEffect(() => {
    viewRef.current?.dispatch({ effects: vimCompartment.reconfigure(vimExtension(isVimMode)) })
  }, [isVimMode])

  useEffect(() => {
    viewRef.current?.dispatch({ effects: editorShortcutsCompartment.reconfigure(editorShortcutsExtension(editorShortcuts)) })
  }, [editorShortcuts])

  useEffect(() => {
    const cursor = cursorExtension({ cursorShape, cursorColor, cursorBlinks, cursorGlides, vimMode: isVimMode })
    viewRef.current?.dispatch({ effects: cursorCompartment.reconfigure(cursor) })
  }, [cursorShape, cursorColor, cursorBlinks, cursorGlides, isVimMode])

  useEffect(() => {
    if (viewRef.current !== null) {
      revealPendingTarget(viewRef.current, filePath)
    }
  }, [target, filePath])

  useEffect(() => {
    let view: EditorView | null = null
    let isCancelled = false
    let server: PreparedServer | null = null
    let stopFollowingDisk: (() => void) | null = null

    async function checkDisk(mountedView: EditorView): Promise<void> {
      const text = await window.api.files.read(filePath).catch(() => null)
      if (text === null) {
        void useMissingFilesStore.getState().check()
      }
      if (text === null || isCancelled) {
        return
      }
      if (text === mountedView.state.doc.toString()) {
        setDiskText(null)
      } else if (isFileModified(tabId)) {
        setDiskText(text)
      } else {
        showDiskText(mountedView, text)
        setDiskText(null)
      }
    }

    async function connectLanguageServer(mountedView: EditorView, language: LanguageDefinition): Promise<void> {
      const prepared = await prepareLanguageServer(filePath, language.serverLanguageId ?? language.id)
      if (prepared === null) {
        return
      }
      if (isCancelled) {
        detachLanguageServer(null, prepared)
        return
      }
      server = prepared
      attachLanguageServer(mountedView, prepared)
    }

    async function mountEditor(): Promise<void> {
      const state = getSavedEditorState(filePath) ?? (await buildEditorState(tabId, filePath))
      if (isCancelled || hostRef.current === null) {
        return
      }
      view = new EditorView({ state, parent: hostRef.current })
      view.dispatch({ effects: currentSettingsEffects() })
      viewRef.current = view
      setIsOpening(false)
      const mountedView = view
      stopFollowingDisk = followDiskChanges(filePath, () => void checkDisk(mountedView))
      void checkDisk(mountedView)
      revealPendingTarget(view, filePath)
      const language = enabledLanguageFor(filePath, view.state.doc.line(1).text)
      connectVimFileActions(mountedView, {
        save: () => saveFile(mountedView, tabId, filePath, language, false),
        close: () => useWorkspaceStore.getState().closeTab(tabId),
        hasUnsavedChanges: () => isFileModified(tabId)
      })
      if (language !== null && language.canLint) {
        lintNow(view)
      }
      if (language !== null && language.isGenerated !== true) {
        void connectLanguageServer(view, language)
      }
    }

    setErrorMessage(null)
    setIsOpening(true)
    mountEditor().catch((error: unknown) => setErrorMessage(friendlyErrorMessage(error, 'Could not open this file.')))

    return () => {
      isCancelled = true
      viewRef.current = null
      stopFollowingDisk?.()
      if (server !== null) {
        detachLanguageServer(view, server)
      }
      if (view !== null) {
        saveEditorState(filePath, view.state)
        view.destroy()
      }
    }
  }, [tabId, filePath])

  if (errorMessage !== null) {
    return <div className="editor-error">{errorMessage}</div>
  }
  return (
    <div className="editor-frame">
      {isMissing && (
        <Notice
          tone="warning"
          title="This file was deleted or moved outside O-BROS."
          actions={
            <>
              <Button variant="outline" onClick={saveAgain}>
                Save again
              </Button>
              <Button variant="outline" onClick={() => useWorkspaceStore.getState().closeTab(tabId)}>
                Close tab
              </Button>
            </>
          }
        >
          Your text is still here. O-BROS will not save it until you choose Save again, so a deleted file or folder does not come back by accident.
        </Notice>
      )}
      {diskText !== null && (
        <Notice
          tone="warning"
          title="This file changed on disk."
          actions={
            <>
              <Button variant="primary" onClick={reloadFromDisk}>
                Reload
              </Button>
              <Button variant="outline" onClick={() => setDiskText(null)}>
                Keep mine
              </Button>
            </>
          }
        >
          You have unsaved changes. Reload shows the new version; Keep mine leaves your text, and saving writes over the file.
        </Notice>
      )}
      <div className="editor-host" ref={hostRef} />
      {isOpening && errorMessage === null && (
        <div className="loading-overlay">
          <LoadingText text={`Opening ${lastPathSegment(filePath)}…`} isDelayed />
        </div>
      )}
    </div>
  )
}
