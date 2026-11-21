import { EditorState, type Extension, type StateEffect } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { activeColorTheme } from '../../state/colorThemeStore'
import { isLanguageEnabled, useEditorSettingsStore } from '../../state/editorSettingsStore'
import { useShortcutsStore } from '../../state/shortcutsStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { autoSaveExtension } from './autoSaveExtension'
import { isFromDisk } from './diskSync'
import { cursorCompartment, cursorExtension } from './editorCursor'
import { formatWithNotice, saveFile } from './editorFileActions'
import { editorMotionTheme } from './editorMotion'
import { editorSetup } from './editorSetup'
import { editorShortcutsCompartment, editorShortcutsExtension } from './editorShortcuts'
import { colorThemeCompartment, colorThemeExtension, editorLayoutTheme } from './editorTheme'
import { languageServerCompartment } from './languageServer/languageServerSupport'
import { findLanguageForFile, type LanguageDefinition } from './languageRegistry'
import { lintExtensionFor } from './lintExtension'
import { openDroppedFiles } from './openDroppedFiles'
import { smartCompletion } from './smartCompletion'
import { vimCompartment, vimExtension } from './vimMode'

export function currentColorThemeExtension(): Extension {
  return colorThemeExtension(activeColorTheme())
}

export function currentSettingsEffects(): StateEffect<unknown>[] {
  const settings = useEditorSettingsStore.getState()
  return [
    colorThemeCompartment.reconfigure(currentColorThemeExtension()),
    vimCompartment.reconfigure(vimExtension(settings.vimMode)),
    cursorCompartment.reconfigure(cursorExtension(settings)),
    editorShortcutsCompartment.reconfigure(editorShortcutsExtension(useShortcutsStore.getState().editorShortcuts))
  ]
}

export function enabledLanguageFor(filePath: string, firstLine: string): LanguageDefinition | null {
  const language = findLanguageForFile(filePath, firstLine)
  const settings = useEditorSettingsStore.getState()
  return language !== null && isLanguageEnabled(settings, language.id) ? language : null
}

async function languageExtensionsFor(filePath: string, language: LanguageDefinition | null): Promise<Extension[]> {
  if (language === null) {
    return []
  }
  const extensions: Extension[] = [await language.load()]
  if (language.canLint) {
    extensions.push(lintExtensionFor(filePath))
  }
  return extensions
}

function fileShortcuts(tabId: string, filePath: string, language: LanguageDefinition | null): Extension {
  return keymap.of([
    {
      key: 'Mod-s',
      run: (view) => {
        void saveFile(view, tabId, filePath, language, false)
        return true
      }
    },
    {
      key: 'Shift-Alt-f',
      run: (view) => {
        void formatWithNotice(view, filePath, language)
        return true
      }
    }
  ])
}

function reportModification(tabId: string): Extension {
  return EditorView.updateListener.of((update) => {
    if (update.docChanged && !isFromDisk(update)) {
      useWorkspaceStore.getState().setFileModified(tabId, true)
    }
  })
}

export async function buildEditorState(tabId: string, filePath: string): Promise<EditorState> {
  const content = await window.api.files.read(filePath)
  const language = enabledLanguageFor(filePath, content.split('\n', 1)[0])
  const languageExtensions = await languageExtensionsFor(filePath, language)

  const settings = useEditorSettingsStore.getState()

  return EditorState.create({
    doc: content,
    extensions: [
      vimCompartment.of(vimExtension(settings.vimMode)),
      cursorCompartment.of(cursorExtension(settings)),
      editorShortcutsCompartment.of(editorShortcutsExtension(useShortcutsStore.getState().editorShortcuts)),
      editorSetup,
      editorLayoutTheme,
      editorMotionTheme,
      colorThemeCompartment.of(currentColorThemeExtension()),
      fileShortcuts(tabId, filePath, language),
      openDroppedFiles,
      reportModification(tabId),
      autoSaveExtension((view) => void saveFile(view, tabId, filePath, language, true)),
      languageServerCompartment.of([]),
      smartCompletion(filePath),
      ...languageExtensions
    ]
  })
}
