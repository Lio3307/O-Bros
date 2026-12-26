import { MAX_TERMINAL_NAME_LENGTH } from '../../shared/terminalNames'
import { putInGroup, takeOutOfGroup, type TabGroup } from '../features/terminal/tabGroups'
import { clearTabSelection } from './tabSelectionStore'
import { askForText } from './textPromptStore'
import { isTerminalTab, useWorkspaceStore, type TerminalTab } from './workspaceStore'

function changeTerminals(shouldChange: (tab: TerminalTab) => boolean, change: (tab: TerminalTab) => TerminalTab) {
  return useWorkspaceStore.getState().tabs.map((tab) => (isTerminalTab(tab) && shouldChange(tab) ? change(tab) : tab))
}

function changeGroup(groupId: string, change: Partial<TabGroup>): void {
  const { groups } = useWorkspaceStore.getState()
  useWorkspaceStore.setState({ groups: groups.map((group) => (group.id === groupId ? { ...group, ...change } : group)) })
}

async function askForGroupName(title: string, initialValue: string, confirmLabel: string): Promise<string | null> {
  const name = await askForText({ title, initialValue, placeholder: 'Group name', confirmLabel })
  return name === null ? null : name.slice(0, MAX_TERMINAL_NAME_LENGTH)
}

export async function groupTerminals(tabIds: string[]): Promise<void> {
  const name = await askForGroupName('New group', `Group ${useWorkspaceStore.getState().groups.length + 1}`, 'Create group')
  const members = useWorkspaceStore.getState().tabs.filter(isTerminalTab).filter((tab) => tabIds.includes(tab.id))
  if (name === null || members.length === 0) {
    return
  }
  const group: TabGroup = { id: crypto.randomUUID(), name, isPinned: members.every((tab) => tab.isPinned === true), isCollapsed: false }
  useWorkspaceStore.setState({
    groups: [...useWorkspaceStore.getState().groups, group],
    tabs: changeTerminals((tab) => members.includes(tab), (tab) => putInGroup(tab, group.id))
  })
  clearTabSelection()
}

export function addToGroup(tabIds: string[], groupId: string): void {
  useWorkspaceStore.setState({ tabs: changeTerminals((tab) => tabIds.includes(tab.id), (tab) => putInGroup(tab, groupId)) })
  clearTabSelection()
}

export function removeFromGroup(tabIds: string[]): void {
  useWorkspaceStore.setState({
    tabs: changeTerminals((tab) => tabIds.includes(tab.id) && tab.groupId !== undefined, (tab) => takeOutOfGroup(tab))
  })
  clearTabSelection()
}

export function pinTerminals(tabIds: string[], isPinned: boolean): void {
  useWorkspaceStore.setState({ tabs: changeTerminals((tab) => tabIds.includes(tab.id), (tab) => ({ ...tab, isPinned })) })
  clearTabSelection()
}

export async function renameGroup(group: TabGroup): Promise<void> {
  const name = await askForGroupName('Rename group', group.name, 'Rename')
  if (name !== null) {
    changeGroup(group.id, { name })
  }
}

export function toggleGroupPinned(group: TabGroup): void {
  changeGroup(group.id, { isPinned: !group.isPinned })
}

export function toggleGroupCollapsed(group: TabGroup): void {
  changeGroup(group.id, { isCollapsed: !group.isCollapsed })
}

export function ungroup(group: TabGroup): void {
  useWorkspaceStore.setState({ tabs: changeTerminals((tab) => tab.groupId === group.id, (tab) => takeOutOfGroup(tab, group.isPinned)) })
}
