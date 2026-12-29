import type { EditorView } from '@codemirror/view'
import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { lastPathSegment } from '../../../shared/paths'
import { askToConfirm } from '../../state/confirmStore'
import { useEditorSettingsStore } from '../../state/editorSettingsStore'
import { isFileMissing, useMissingFilesStore } from '../../state/missingFilesStore'
import { toast } from '../../state/toastStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { askToTrustFolder } from '../trust/folderTrustPrompt'
import { formatDocument } from './formatDocument'
import type { LanguageDefinition } from './languageRegistry'
import { lintNow } from './lintExtension'

export function isFileModified(tabId: string): boolean {
  const tab = useWorkspaceStore.getState().tabs.find((candidate) => candidate.id === tabId)
  return tab?.kind === 'file' && tab.isModified
}

async function explainMissingFormatter(folderToTrust: string | null): Promise<void> {
  if (folderToTrust === null) {
    toast.warning('This project does not use Prettier or oxfmt, so there is nothing to format with.')
    return
  }
  await askToTrustFolder(folderToTrust)
}

async function formatAndReport(view: EditorView, filePath: string, isAsked: boolean): Promise<void> {
  const outcome = await formatDocument(view, filePath)
  if (outcome.kind === 'failed') {
    toast.error('Could not format this file. It may contain a syntax error.')
  } else if (outcome.kind === 'unavailable' && isAsked) {
    await explainMissingFormatter(outcome.folderToTrust)
  }
}

export async function formatWithNotice(view: EditorView, filePath: string, language: LanguageDefinition | null): Promise<void> {
  if (language === null || !language.canFormat) {
    toast.warning('Formatting is not available for this file type.')
    return
  }
  await formatAndReport(view, filePath, true)
}

function askToSaveAgain(filePath: string): Promise<boolean> {
  return askToConfirm({
    title: `Save "${lastPathSegment(filePath)}" again?`,
    message: `It was deleted or moved outside O-BROS. Saving creates it again here:
${filePath}`,
    confirmLabel: 'Save again',
    tone: 'warning'
  })
}

export async function saveFile(
  view: EditorView,
  tabId: string,
  filePath: string,
  language: LanguageDefinition | null,
  isAutomatic: boolean
): Promise<void> {
  if (isFileMissing(filePath)) {
    if (isAutomatic || !(await askToSaveAgain(filePath))) {
      return
    }
  }
  const wantsFormat = useEditorSettingsStore.getState().formatOnSave && language !== null && language.canFormat
  if (wantsFormat && !isAutomatic) {
    await formatAndReport(view, filePath, false)
  }
  try {
    await window.api.files.write(filePath, view.state.doc.toString())
    useWorkspaceStore.getState().setFileModified(tabId, false)
    void useMissingFilesStore.getState().check()
    if (!isAutomatic) {
      toast.success('Saved ' + lastPathSegment(filePath) + '.')
    }
    if (language !== null && language.canLint) {
      lintNow(view)
    }
  } catch (error) {
    toast.error(friendlyErrorMessage(error, 'Could not save this file.'))
  }
}

export async function saveMissingFileAgain(view: EditorView, tabId: string, filePath: string): Promise<void> {
  if (!(await askToSaveAgain(filePath))) {
    return
  }
  await window.api.files.write(filePath, view.state.doc.toString()).then(
    () => {
      useWorkspaceStore.getState().setFileModified(tabId, false)
      toast.success('Saved ' + lastPathSegment(filePath) + ' again.')
    },
    (error: unknown) => toast.error(friendlyErrorMessage(error, 'Could not save it. Its folder may be gone too.'))
  )
  await useMissingFilesStore.getState().check()
}
