import { useLayoutStore } from '../../state/layoutStore'
import { tabWithPane, useWorkspaceStore, type TerminalTab } from '../../state/workspaceStore'

export function findTabOfPane(paneId: string): TerminalTab | null {
  return tabWithPane(useWorkspaceStore.getState().tabs, paneId) ?? null
}

export function goToPane(paneId: string): void {
  window.focus()
  const tab = findTabOfPane(paneId)
  if (tab !== null) {
    useWorkspaceStore.getState().focusPane(tab.id, paneId)
    useWorkspaceStore.getState().activateTab(tab.id)
    useLayoutStore.getState().showSection('projects')
  }
}
