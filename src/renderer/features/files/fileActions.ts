import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { isPathInside, lastPathSegment, parentPath, relativePathFrom } from '../../../shared/paths'
import { pluralize } from '../../../shared/pluralize'
import type { EntryKind } from '../../../shared/types'
import { useFileTreeStore } from '../../state/fileTreeStore'
import { openTerminalIn } from '../../state/openTerminal'
import { useProjectsStore } from '../../state/projectsStore'
import { toast } from '../../state/toastStore'
import { useTeamStore } from '../../state/teamStore'
import { isTerminalTab, useWorkspaceStore } from '../../state/workspaceStore'

function unsavedTitlesInside(path: string): string[] {
  return useWorkspaceStore
    .getState()
    .tabs.filter((tab) => tab.kind === 'file' && tab.isModified && isPathInside(tab.path, path))
    .map((tab) => tab.title)
}

function warnAboutUnsavedFiles(path: string, action: string): boolean {
  const titles = unsavedTitlesInside(path)
  if (titles.length === 0) {
    return false
  }
  toast.warning(`Save or close ${titles.join(', ')} before you ${action}.`)
  return true
}

export function openTerminalCountInside(path: string): number {
  const panes = useWorkspaceStore.getState().tabs.filter(isTerminalTab).flatMap((tab) => Object.values(tab.panes))
  const members = useTeamStore.getState().members
  return [...panes.map((pane) => pane.cwd), ...members.map((member) => member.cwd)].filter((cwd) => cwd !== null && isPathInside(cwd, path)).length
}

function warnAboutOpenTerminals(path: string, action: string): boolean {
  const count = openTerminalCountInside(path)
  if (count === 0) {
    return false
  }
  toast.warning(`Close the ${pluralize(count, 'terminal', 'terminals')} open in "${lastPathSegment(path)}" before you ${action}. Windows keeps a folder locked while a terminal uses it.`)
  return true
}

function isBlocked(path: string, action: string): boolean {
  return warnAboutUnsavedFiles(path, action) || warnAboutOpenTerminals(path, action)
}

function followMovedFolder(oldPath: string, newPath: string | null): void {
  const projects = useProjectsStore.getState()
  const active = projects.activeProjectPath
  if (active !== null && isPathInside(active, oldPath)) {
    projects.selectProject(newPath === null ? parentPath(oldPath) : newPath + active.slice(oldPath.length))
  }
  useWorkspaceStore.getState().closeFileTabsInside(oldPath)
  useFileTreeStore.getState().refresh()
  void projects.load()
}

export async function createEntry(parentPath: string, name: string, kind: EntryKind): Promise<boolean> {
  try {
    const createdPath = await window.api.files.create({ parentPath, name, kind })
    useFileTreeStore.getState().refresh()
    toast.success(`Created "${name}".`)
    if (kind === 'file') {
      useWorkspaceStore.getState().openFileTab(createdPath)
    }
    return true
  } catch (error) {
    toast.error(friendlyErrorMessage(error, `Could not create "${name}".`))
    return false
  }
}

export async function renameEntry(path: string, newName: string): Promise<boolean> {
  if (isBlocked(path, 'rename it')) {
    return false
  }
  try {
    followMovedFolder(path, await window.api.files.rename({ path, newName }))
    toast.success(`Renamed to "${newName}".`)
    return true
  } catch (error) {
    toast.error(friendlyErrorMessage(error, 'Could not rename it.'))
    return false
  }
}

export async function deleteEntry(path: string): Promise<boolean> {
  if (isBlocked(path, 'delete it')) {
    return false
  }
  try {
    await window.api.files.trash(path)
    followMovedFolder(path, null)
    toast.success(`Moved "${lastPathSegment(path)}" to the Recycle Bin or Trash.`)
    return true
  } catch (error) {
    toast.error(friendlyErrorMessage(error, 'Could not delete it.'))
    return false
  }
}

export async function moveEntry(path: string, targetFolder: string): Promise<boolean> {
  if (isBlocked(path, 'move it')) {
    return false
  }
  try {
    followMovedFolder(path, await window.api.files.move({ path, targetFolder }))
    toast.success(`Moved "${lastPathSegment(path)}" into "${lastPathSegment(targetFolder)}".`)
    return true
  } catch (error) {
    toast.error(friendlyErrorMessage(error, 'Could not move it.'))
    return false
  }
}

async function copyText(text: string, successMessage: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(successMessage)
  } catch {
    toast.error('Could not copy to the clipboard.')
  }
}

export function copyPath(path: string): Promise<void> {
  return copyText(path, 'Path copied.')
}

export function copyRelativePath(path: string): Promise<void> {
  const { roots } = useProjectsStore.getState()
  const root = roots.find((candidate) => isPathInside(path, candidate.path))
  const text = root === undefined ? path : relativePathFrom(path, root.path)
  return copyText(text, 'Relative path copied.')
}

export async function revealInFileExplorer(path: string): Promise<void> {
  try {
    await window.api.shell.reveal(path)
  } catch (error) {
    toast.error(friendlyErrorMessage(error, 'Could not show it in the file explorer.'))
  }
}

export function openFolderInTerminal(folderPath: string): void {
  openTerminalIn(folderPath)
}
