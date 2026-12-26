import { useLayoutStore } from './layoutStore'
import { tabWithPane, useWorkspaceStore, type TerminalPaneInfo } from './workspaceStore'

export function findTerminalPane(paneId: string): TerminalPaneInfo | null {
  return tabWithPane(useWorkspaceStore.getState().tabs, paneId)?.panes[paneId] ?? null
}

export function focusTerminalPane(paneId: string): boolean {
  const workspace = useWorkspaceStore.getState()
  const tab = tabWithPane(workspace.tabs, paneId)
  if (tab === undefined) {
    return false
  }
  workspace.activateTab(tab.id)
  workspace.focusPane(tab.id, paneId)
  useLayoutStore.getState().openSection('projects')
  return true
}
