import { create } from 'zustand'
import { tabsInActiveProject } from './activeProjectTabs'
import { isTerminalTab, useWorkspaceStore, type TerminalTab } from './workspaceStore'

interface TabSelectionState {
  tabIds: string[]
}

interface SelectingClick {
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}

export const useTabSelectionStore = create<TabSelectionState>()(() => ({ tabIds: [] }))

export function clearTabSelection(): void {
  if (useTabSelectionStore.getState().tabIds.length > 0) {
    useTabSelectionStore.setState({ tabIds: [] })
  }
}

export function isSelectingClick(event: SelectingClick): boolean {
  return event.ctrlKey || event.metaKey || event.shiftKey
}

function activeTerminalId(): string | null {
  const { activeTabId } = useWorkspaceStore.getState()
  return tabsInActiveProject().some((tab) => tab.id === activeTabId && isTerminalTab(tab)) ? activeTabId : null
}

function toggled(tabId: string): string[] {
  const { tabIds } = useTabSelectionStore.getState()
  if (tabIds.includes(tabId)) {
    return tabIds.filter((id) => id !== tabId)
  }
  const activeId = activeTerminalId()
  const start = tabIds.length === 0 && activeId !== null && activeId !== tabId ? [activeId] : tabIds
  return [...start, tabId]
}

function rangeTo(tabId: string): string[] | null {
  const rowIds = tabsInActiveProject().filter(isTerminalTab).map((tab) => tab.id)
  const from = rowIds.indexOf(activeTerminalId() ?? tabId)
  const to = rowIds.indexOf(tabId)
  return from < 0 || to < 0 ? null : rowIds.slice(Math.min(from, to), Math.max(from, to) + 1)
}

export function selectTerminal(tabId: string, event: SelectingClick): void {
  useTabSelectionStore.setState({ tabIds: (event.shiftKey ? rangeTo(tabId) : null) ?? toggled(tabId) })
}

export function terminalsToChange(clicked: TerminalTab): TerminalTab[] {
  const { tabIds } = useTabSelectionStore.getState()
  if (!tabIds.includes(clicked.id)) {
    return [clicked]
  }
  return useWorkspaceStore.getState().tabs.filter(isTerminalTab).filter((tab) => tabIds.includes(tab.id))
}
