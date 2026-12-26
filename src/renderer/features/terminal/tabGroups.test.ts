import { describe, expect, it } from 'vitest'
import type { TerminalTab, WorkspaceTab } from '../../state/workspaceStore'
import { arrangeTabs, groupsInUse, shownTabsOf, tabUnits, type TabGroup } from './tabGroups'

function terminal(id: string, extra: Partial<TerminalTab> = {}): TerminalTab {
  return { kind: 'terminal', id, title: id, isTitleFromAgent: false, cwd: null, createdAt: 1, layout: { kind: 'pane', paneId: id }, panes: {}, focusedPaneId: id, ...extra }
}

const file: WorkspaceTab = { kind: 'file', id: 'file', title: 'a.ts', path: 'a.ts', isModified: false }
const api: TabGroup = { id: 'api', name: 'API', isPinned: false, isCollapsed: false }

function idsOf(tabs: WorkspaceTab[]): string[] {
  return tabs.map((tab) => tab.id)
}

describe('arrangeTabs', () => {
  it('keeps the members of a group together, where its first member is', () => {
    const tabs = [terminal('a'), terminal('b', { groupId: 'api' }), file, terminal('c', { groupId: 'api' })]
    expect(idsOf(arrangeTabs(tabs, [api]))).toEqual(['a', 'b', 'c', 'file'])
  })

  it('puts pinned terminals and pinned groups first, in their own order', () => {
    const tabs = [terminal('a'), terminal('b', { groupId: 'api' }), terminal('c', { isPinned: true })]
    expect(idsOf(arrangeTabs(tabs, [{ ...api, isPinned: true }]))).toEqual(['b', 'c', 'a'])
  })

  it('returns the same list when nothing moves', () => {
    const tabs = [terminal('a'), file]
    expect(arrangeTabs(tabs, [])).toBe(tabs)
  })

  it('treats a terminal whose group is gone as a terminal of its own', () => {
    expect(tabUnits([terminal('a', { groupId: 'gone' })], [])[0].group).toBeNull()
  })
})

it('forgets groups without terminals', () => {
  expect(groupsInUse([terminal('a')], [api])).toEqual([])
})

it('a collapsed group still shows the terminal you are in', () => {
  const [unit] = tabUnits([terminal('a', { groupId: 'api' }), terminal('b', { groupId: 'api' })], [{ ...api, isCollapsed: true }])
  expect(idsOf(shownTabsOf(unit, 'b'))).toEqual(['b'])
  expect(shownTabsOf(unit, null)).toEqual([])
})
