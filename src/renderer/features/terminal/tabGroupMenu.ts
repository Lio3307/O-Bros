import { tabsInActiveProject } from '../../state/activeProjectTabs'
import { requestCloseGroup } from '../../state/requestCloseTab'
import { addToGroup, groupTerminals, pinTerminals, removeFromGroup, renameGroup, toggleGroupPinned, ungroup } from '../../state/tabGroupActions'
import { terminalsToChange } from '../../state/tabSelectionStore'
import { useWorkspaceStore, type TerminalTab } from '../../state/workspaceStore'
import type { PopupMenuItem } from '../../ui/molecules/PopupMenu'
import { groupOfTab, groupsInUse, type TabGroup } from './tabGroups'

function pinItems(terminals: TerminalTab[], groups: TabGroup[]): PopupMenuItem[] {
  const ungrouped = terminals.filter((tab) => groupOfTab(tab, groups) === null)
  if (ungrouped.length === 0) {
    return []
  }
  const arePinned = ungrouped.every((tab) => tab.isPinned === true)
  const verb = arePinned ? 'Unpin' : 'Pin'
  return [
    {
      label: ungrouped.length === 1 ? verb : `${verb} ${ungrouped.length} terminals`,
      onSelect: () => pinTerminals(ungrouped.map((tab) => tab.id), !arePinned)
    }
  ]
}

export function terminalGroupItems(clicked: TerminalTab): PopupMenuItem[] {
  const { groups } = useWorkspaceStore.getState()
  const terminals = terminalsToChange(clicked)
  const tabIds = terminals.map((tab) => tab.id)
  const otherGroups = groupsInUse(tabsInActiveProject(), groups).filter((group) => terminals.some((tab) => tab.groupId !== group.id))
  const isAnyGrouped = terminals.some((tab) => groupOfTab(tab, groups) !== null)
  return [
    ...pinItems(terminals, groups),
    { label: terminals.length === 1 ? 'New group…' : `Group ${terminals.length} terminals…`, onSelect: () => void groupTerminals(tabIds) },
    ...otherGroups.map((group) => ({ label: `Add to ${group.name}`, onSelect: () => addToGroup(tabIds, group.id) })),
    ...(isAnyGrouped ? [{ label: 'Remove from group', onSelect: () => removeFromGroup(tabIds) }] : [])
  ]
}

export function groupMenuItems(group: TabGroup): PopupMenuItem[] {
  return [
    { label: 'Rename group…', onSelect: () => void renameGroup(group) },
    { label: group.isPinned ? 'Unpin group' : 'Pin group', onSelect: () => toggleGroupPinned(group) },
    { label: 'Ungroup', onSelect: () => ungroup(group) },
    { label: 'Close group', isDanger: true, hasSeparatorBefore: true, onSelect: () => void requestCloseGroup(group) }
  ]
}
