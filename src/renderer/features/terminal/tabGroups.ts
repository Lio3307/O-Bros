import type { TerminalTab, WorkspaceTab } from '../../state/workspaceStore'

export interface TabGroup {
  id: string
  name: string
  isPinned: boolean
  isCollapsed: boolean
}

export interface TabUnit<Tab extends WorkspaceTab = WorkspaceTab> {
  key: string
  group: TabGroup | null
  tabs: Tab[]
}

export function groupOfTab(tab: WorkspaceTab, groups: TabGroup[]): TabGroup | null {
  if (tab.kind !== 'terminal' || tab.groupId === undefined) {
    return null
  }
  return groups.find((group) => group.id === tab.groupId) ?? null
}

export function isPinnedTab(tab: WorkspaceTab, groups: TabGroup[]): boolean {
  return groupOfTab(tab, groups)?.isPinned ?? (tab.kind === 'terminal' && tab.isPinned === true)
}

export function tabUnits<Tab extends WorkspaceTab>(tabs: Tab[], groups: TabGroup[]): TabUnit<Tab>[] {
  const units: TabUnit<Tab>[] = []
  for (const tab of tabs) {
    const group = groupOfTab(tab, groups)
    const known = group === null ? undefined : units.find((unit) => unit.group === group)
    if (known === undefined) {
      units.push({ key: group?.id ?? tab.id, group, tabs: [tab] })
    } else {
      known.tabs.push(tab)
    }
  }
  return units
}

export function arrangeTabs(tabs: WorkspaceTab[], groups: TabGroup[]): WorkspaceTab[] {
  const units = tabUnits(tabs, groups)
  const isPinnedUnit = (unit: TabUnit) => isPinnedTab(unit.tabs[0], groups)
  const arranged = [...units.filter(isPinnedUnit), ...units.filter((unit) => !isPinnedUnit(unit))].flatMap((unit) => unit.tabs)
  return arranged.every((tab, index) => tab === tabs[index]) ? tabs : arranged
}

export function groupsInUse(tabs: WorkspaceTab[], groups: TabGroup[]): TabGroup[] {
  const used = groups.filter((group) => tabs.some((tab) => tab.kind === 'terminal' && tab.groupId === group.id))
  return used.length === groups.length ? groups : used
}

export function shownTabsOf<Tab extends WorkspaceTab>(unit: TabUnit<Tab>, activeTabId: string | null): Tab[] {
  return unit.group?.isCollapsed === true ? unit.tabs.filter((tab) => tab.id === activeTabId) : unit.tabs
}

export function putInGroup(tab: TerminalTab, groupId: string): TerminalTab {
  return { ...tab, groupId, isPinned: false }
}

export function takeOutOfGroup(tab: TerminalTab, isPinned = false): TerminalTab {
  return { ...tab, groupId: undefined, isPinned }
}
