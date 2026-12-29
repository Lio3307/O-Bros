import { create } from 'zustand'
import { closestProject } from '../../shared/closestProject'
import { isPathInside, lastPathSegment, parentPath } from '../../shared/paths'
import { nextTerminalNumber } from '../../shared/terminalNames'
import type { AccountRef } from '../../shared/types'
import { forgetEditorState } from '../features/editor/editorSessions'
import { activeAccountRefs } from './accountsStore'
import { useRecentFilesStore } from './recentFilesStore'
import { useProjectsStore } from './projectsStore'
import {
  listPaneIds,
  removePaneFromLayout,
  setSplitRatio,
  movePaneInLayout,
  splitPaneInLayout,
  type PaneLayout,
  type SplitDirection,
  type SplitPath
} from '../features/terminal/paneTree'
import { belongsToProject, isLocationInProject, neighbourTabId, tabLocation, tabsOfProject } from '../features/terminal/projectTabs'
import { arrangeTabs, groupsInUse, isPinnedTab, putInGroup, takeOutOfGroup, type TabGroup } from '../features/terminal/tabGroups'
import { bareProgram } from '../../shared/agentSessions'
import { moveItem } from '../features/terminal/tabOrder'
import { directionOfSide, isBeforeSide, splitAfterChange, type EdgeSide, type WorkspaceSplit } from '../features/terminal/workspaceSplit'
import { joinTerminalTabs, panesNamedAfterTab, splitOffPane } from '../features/terminal/tabJoin'

export interface TerminalPaneInfo {
  id: string
  title: string
  cwd: string | null
  accounts: AccountRef[]
  startCommand: string | null
  agentCommand: string | null
  isAgentRunning: boolean
  conversationId?: string
  agentSince?: number
  hasAgentEnded?: boolean
}

export interface PaneAgent {
  command: string
  label: string
}

export interface TerminalTab {
  kind: 'terminal'
  id: string
  title: string
  isTitleFromAgent: boolean
  hasNumberTitle?: boolean
  cwd: string | null
  createdAt: number
  layout: PaneLayout
  panes: Record<string, TerminalPaneInfo>
  focusedPaneId: string
  groupId?: string
  isPinned?: boolean
}

export interface FileTab {
  kind: 'file'
  id: string
  title: string
  path: string
  isModified: boolean
}

export type WorkspaceTab = TerminalTab | FileTab

export interface NewTerminalOptions {
  cwd: string | null
  accounts?: AccountRef[]
  startCommand?: string
  agentCommand?: string
  conversationId?: string
  title?: string
}

interface WorkspaceState {
  tabs: WorkspaceTab[]
  groups: TabGroup[]
  activeTabId: string | null
  split: WorkspaceSplit | null
  draggedTabId: string | null
  draggedPaneId: string | null
  showSplit: (split: WorkspaceSplit, activeTabId: string) => void
  closeSplit: () => void
  resizeWorkspaceSplit: (ratio: number) => void
  setDraggedTab: (tabId: string | null) => void
  setDraggedPane: (paneId: string | null) => void
  movePane: (tabId: string, paneId: string, targetPaneId: string, side: EdgeSide) => void
  openTerminalTab: (options: NewTerminalOptions) => void
  openFileTab: (filePath: string) => void
  activateTab: (tabId: string) => void
  closeTab: (tabId: string) => void
  closeOtherTabs: (tabId: string) => void
  closeFileTabsInside: (path: string) => void
  moveTab: (draggedTabId: string, targetTabId: string) => void
  restoreTabs: (tabs: WorkspaceTab[], activeTabId: string | null, split: WorkspaceSplit | null, groups?: TabGroup[]) => void
  renameTab: (tabId: string, title: string) => void
  splitPane: (tabId: string, paneId: string, direction: SplitDirection) => void
  joinTabs: (keptTabId: string, movedTabId: string, split: WorkspaceSplit) => void
  movePaneToNewTab: (tabId: string, paneId: string) => void
  closePane: (tabId: string, paneId: string) => void
  resizeSplit: (tabId: string, path: SplitPath, ratio: number) => void
  renamePane: (tabId: string, paneId: string, title: string) => void
  focusPane: (tabId: string, paneId: string) => void
  setPaneAgent: (paneId: string, agent: PaneAgent | null) => void
  startPaneAgent: (paneId: string, conversationId: string | undefined) => void
  endPaneAgent: (paneId: string) => void
  setPaneConversation: (paneId: string, conversationId: string) => void
  forgetPaneAgent: (paneId: string) => void
  setFileModified: (tabId: string, isModified: boolean) => void
}

const AGENT_NOTICED_WITHIN_MS = 60_000

function newId(): string {
  return crypto.randomUUID()
}

function tabRowOf(location: string | null): string | null {
  const { activeProjectPath, roots } = useProjectsStore.getState()
  if (location === null || isLocationInProject(location, activeProjectPath)) {
    return location === null ? null : activeProjectPath
  }
  return closestProject(location, roots)?.path ?? location
}

function namesInRow(tabs: WorkspaceTab[], location: string | null): string[] {
  return tabsOfProject(tabs, tabRowOf(location))
    .filter(isTerminalTab)
    .flatMap((tab) => [tab.title, ...Object.values(panesNamedAfterTab(tab)).map((pane) => pane.title)])
}

function hasDefaultTitle(tab: TerminalTab): boolean {
  if (tab.hasNumberTitle === true) {
    return true
  }
  return tab.cwd === null ? tab.title.startsWith('Home') : tab.title === lastPathSegment(tab.cwd)
}

function buildTerminalTab(options: NewTerminalOptions, tabs: WorkspaceTab[]): TerminalTab {
  const paneId = newId()
  const title = options.title ?? nextTerminalNumber(namesInRow(tabs, options.cwd))
  return {
    kind: 'terminal',
    id: newId(),
    title,
    isTitleFromAgent: false,
    hasNumberTitle: options.title === undefined,
    cwd: options.cwd,
    createdAt: Date.now(),
    layout: { kind: 'pane', paneId },
    panes: {
      [paneId]: {
        id: paneId,
        title,
        cwd: options.cwd,
        accounts: options.accounts ?? activeAccountRefs(),
        startCommand: options.startCommand ?? null,
        agentCommand: options.agentCommand ?? options.startCommand ?? null,
        isAgentRunning: options.startCommand !== undefined,
        ...(options.conversationId === undefined ? {} : { conversationId: options.conversationId })
      }
    },
    focusedPaneId: paneId
  }
}

export function isTerminalTab(tab: WorkspaceTab): tab is TerminalTab {
  return tab.kind === 'terminal'
}

export function tabWithPane(tabs: WorkspaceTab[], paneId: string): TerminalTab | undefined {
  return tabs.filter(isTerminalTab).find((tab) => paneId in tab.panes)
}

function withoutPane(panes: Record<string, TerminalPaneInfo>, paneId: string): Record<string, TerminalPaneInfo> {
  const remainingPanes = { ...panes }
  delete remainingPanes[paneId]
  return remainingPanes
}

function mapTerminalTab(tabs: WorkspaceTab[], tabId: string, update: (tab: TerminalTab) => TerminalTab): WorkspaceTab[] {
  return tabs.map((tab) => (tab.kind === 'terminal' && tab.id === tabId ? update(tab) : tab))
}

function withPaneChanges(tabs: WorkspaceTab[], tabId: string, paneId: string, changes: Partial<TerminalPaneInfo>): WorkspaceTab[] {
  return mapTerminalTab(tabs, tabId, (tab) => ({ ...tab, panes: { ...tab.panes, [paneId]: { ...tab.panes[paneId], ...changes } } }))
}

function followGroup(tab: TerminalTab, groupId: string | undefined): TerminalTab {
  if (tab.groupId === groupId) {
    return tab
  }
  return groupId === undefined ? takeOutOfGroup(tab) : putInGroup(tab, groupId)
}

function showProjectOf(tab: WorkspaceTab): void {
  const projects = useProjectsStore.getState()
  const location = tabLocation(tab)
  if (location === null || belongsToProject(tab, projects.activeProjectPath)) {
    return
  }
  const fallbackPath = tab.kind === 'file' ? parentPath(location) : location
  projects.selectProject(closestProject(location, projects.roots)?.path ?? fallbackPath)
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  tabs: [],
  groups: [],
  activeTabId: null,
  split: null,
  draggedTabId: null,
  draggedPaneId: null,

  showSplit: (split, activeTabId) => set({ split, activeTabId }),

  closeSplit: () => set({ split: null }),

  resizeWorkspaceSplit: (ratio) => {
    const { split } = get()
    if (split !== null) {
      set({ split: { ...split, ratio } })
    }
  },

  setDraggedTab: (draggedTabId) => set({ draggedTabId }),

  setDraggedPane: (draggedPaneId) => set({ draggedPaneId }),

  movePane: (tabId, paneId, targetPaneId, side) => {
    set({
      tabs: mapTerminalTab(get().tabs, tabId, (tab) => ({
        ...tab,
        layout: movePaneInLayout(tab.layout, paneId, targetPaneId, directionOfSide(side), isBeforeSide(side)),
        focusedPaneId: paneId
      }))
    })
  },

  openTerminalTab: (options) => {
    const tab = buildTerminalTab(options, get().tabs)
    set({ tabs: [...get().tabs, tab], activeTabId: tab.id })
    showProjectOf(tab)
  },

  openFileTab: (filePath) => {
    useRecentFilesStore.getState().record(filePath)
    const existing = get().tabs.find((tab) => tab.kind === 'file' && tab.path === filePath)
    if (existing !== undefined) {
      get().activateTab(existing.id)
      return
    }
    const tab: FileTab = { kind: 'file', id: newId(), title: lastPathSegment(filePath), path: filePath, isModified: false }
    set({ tabs: [...get().tabs, tab], activeTabId: tab.id })
    showProjectOf(tab)
  },

  activateTab: (tabId) => {
    const tab = get().tabs.find((candidate) => candidate.id === tabId)
    set({ activeTabId: tabId })
    if (tab !== undefined) {
      showProjectOf(tab)
    }
  },

  closeTab: (tabId) => {
    const { tabs, activeTabId } = get()
    const closedIndex = tabs.findIndex((tab) => tab.id === tabId)
    const closedTab = tabs[closedIndex]
    if (closedTab === undefined) {
      return
    }
    if (closedTab.kind === 'file') {
      forgetEditorState(closedTab.path)
    }
    const remaining = tabs.filter((tab) => tab.id !== tabId)
    set({
      tabs: remaining,
      activeTabId:
        activeTabId === tabId
          ? neighbourTabId(remaining, closedIndex, useProjectsStore.getState().activeProjectPath)
          : activeTabId
    })
  },

  closeOtherTabs: (tabId) => {
    const { tabs, groups } = get()
    const projectPath = useProjectsStore.getState().activeProjectPath
    const closing = tabs.filter((tab) => tab.id !== tabId && belongsToProject(tab, projectPath) && !isPinnedTab(tab, groups))
    for (const tab of closing) {
      if (tab.kind === 'file') {
        forgetEditorState(tab.path)
      }
    }
    set({ tabs: tabs.filter((tab) => !closing.includes(tab)), activeTabId: tabId })
  },

  closeFileTabsInside: (path) => {
    const affectedTabs = get().tabs.filter((tab) => tab.kind === 'file' && isPathInside(tab.path, path))
    affectedTabs.forEach((tab) => get().closeTab(tab.id))
  },

  moveTab: (draggedTabId, targetTabId) => {
    const { tabs } = get()
    const fromIndex = tabs.findIndex((tab) => tab.id === draggedTabId)
    const toIndex = tabs.findIndex((tab) => tab.id === targetTabId)
    if (fromIndex >= 0 && toIndex >= 0) {
      const target = tabs[toIndex]
      const groupId = isTerminalTab(target) ? target.groupId : undefined
      const joined = mapTerminalTab(tabs, draggedTabId, (tab) => followGroup(tab, groupId))
      set({ tabs: moveItem(joined, fromIndex, toIndex) })
    }
  },

  restoreTabs: (tabs, activeTabId, split, groups = []) => set({ tabs, activeTabId, split, groups }),

  renameTab: (tabId, title) => {
    set({ tabs: get().tabs.map((tab) => (tab.id !== tabId ? tab : isTerminalTab(tab) ? { ...tab, title, isTitleFromAgent: false, hasNumberTitle: false } : { ...tab, title })) })
  },

  splitPane: (tabId, paneId, direction) => {
    const newPaneId = newId()
    const { tabs } = get()
    set({
      tabs: mapTerminalTab(tabs, tabId, (tab) => {
        const source = tab.panes[paneId]
        const newPane: TerminalPaneInfo = {
          id: newPaneId,
          title: nextTerminalNumber(namesInRow(tabs, tab.cwd)),
          cwd: source.cwd,
          accounts: activeAccountRefs(),
          startCommand: null,
          agentCommand: null,
          isAgentRunning: false
        }
        return {
          ...tab,
          layout: splitPaneInLayout(tab.layout, paneId, direction, newPaneId),
          panes: { ...panesNamedAfterTab(tab), [newPaneId]: newPane },
          focusedPaneId: newPaneId
        }
      })
    })
  },

  joinTabs: (keptTabId, movedTabId, split) => {
    const { tabs } = get()
    const kept = tabs.find((tab) => tab.id === keptTabId)
    const moved = tabs.find((tab) => tab.id === movedTabId)
    if (kept === undefined || moved === undefined || kept === moved || !isTerminalTab(kept) || !isTerminalTab(moved)) {
      return
    }
    const joined = joinTerminalTabs(kept, moved, split)
    set({ tabs: tabs.filter((tab) => tab !== moved).map((tab) => (tab === kept ? joined : tab)), activeTabId: keptTabId })
  },

  movePaneToNewTab: (tabId, paneId) => {
    const { tabs } = get()
    const source = tabs.find((tab) => tab.id === tabId)
    if (source === undefined || !isTerminalTab(source)) {
      return
    }
    const result = splitOffPane(source, paneId, newId(), Date.now())
    if (result === null) {
      return
    }
    const index = tabs.indexOf(source)
    set({ tabs: [...tabs.slice(0, index), result.remaining, result.tab, ...tabs.slice(index + 1)], activeTabId: result.tab.id })
  },

  closePane: (tabId, paneId) => {
    const tab = get().tabs.find((candidate) => candidate.kind === 'terminal' && candidate.id === tabId)
    if (tab === undefined || tab.kind !== 'terminal') {
      return
    }
    const remainingLayout = removePaneFromLayout(tab.layout, paneId)
    if (remainingLayout === null) {
      get().closeTab(tabId)
      return
    }
    const remainingPanes = withoutPane(tab.panes, paneId)
    const nextFocusedPaneId = tab.focusedPaneId === paneId ? listPaneIds(remainingLayout)[0] : tab.focusedPaneId
    set({
      tabs: mapTerminalTab(get().tabs, tabId, (current) => ({
        ...current,
        layout: remainingLayout,
        panes: remainingPanes,
        focusedPaneId: nextFocusedPaneId
      }))
    })
  },

  resizeSplit: (tabId, path, ratio) => {
    set({
      tabs: mapTerminalTab(get().tabs, tabId, (tab) => ({ ...tab, layout: setSplitRatio(tab.layout, path, ratio) }))
    })
  },

  renamePane: (tabId, paneId, title) => {
    set({ tabs: withPaneChanges(get().tabs, tabId, paneId, { title }) })
  },

  setPaneAgent: (paneId, agent) => {
    const tab = tabWithPane(get().tabs, paneId)
    if (tab === undefined) {
      return
    }
    const pane = tab.panes[paneId]
    const isRunning = agent !== null
    const isSameAgent = agent === null || (pane.agentCommand !== null && bareProgram(pane.agentCommand) === bareProgram(agent.command))
    const agentCommand = isSameAgent ? pane.agentCommand : agent.command
    const isNewRun = isRunning && (!pane.isAgentRunning || !isSameAgent)
    const newRun = isNewRun ? { conversationId: undefined, agentSince: Date.now() - AGENT_NOTICED_WITHIN_MS, hasAgentEnded: undefined } : {}
    if (pane.isAgentRunning === isRunning && pane.agentCommand === agentCommand) {
      return
    }
    const takesAgentName = agent !== null && (hasDefaultTitle(tab) || tab.isTitleFromAgent)
    set({
      tabs: mapTerminalTab(get().tabs, tab.id, (current) => ({
        ...current,
        title: takesAgentName ? agent.label : current.title,
        isTitleFromAgent: takesAgentName || current.isTitleFromAgent,
        hasNumberTitle: !takesAgentName && current.hasNumberTitle === true,
        panes: { ...current.panes, [paneId]: { ...current.panes[paneId], agentCommand, isAgentRunning: isRunning, ...newRun } }
      }))
    })
  },

  startPaneAgent: (paneId, conversationId) => {
    const tab = tabWithPane(get().tabs, paneId)
    if (tab !== undefined) {
      set({ tabs: withPaneChanges(get().tabs, tab.id, paneId, { isAgentRunning: true, conversationId, agentSince: Date.now(), hasAgentEnded: undefined }) })
    }
  },

  endPaneAgent: (paneId) => {
    const tab = tabWithPane(get().tabs, paneId)
    if (tab !== undefined && tab.panes[paneId].isAgentRunning) {
      set({ tabs: withPaneChanges(get().tabs, tab.id, paneId, { isAgentRunning: false, hasAgentEnded: true }) })
    }
  },

  setPaneConversation: (paneId, conversationId) => {
    const tab = tabWithPane(get().tabs, paneId)
    if (tab === undefined || tab.panes[paneId].conversationId === conversationId) {
      return
    }
    set({ tabs: withPaneChanges(get().tabs, tab.id, paneId, { conversationId }) })
  },

  forgetPaneAgent: (paneId) => {
    const tab = tabWithPane(get().tabs, paneId)
    if (tab === undefined) {
      return
    }
    set({
      tabs: mapTerminalTab(get().tabs, tab.id, (current) => {
        const { conversationId: _forgotten, ...pane } = current.panes[paneId]
        return { ...current, panes: { ...current.panes, [paneId]: { ...pane, agentCommand: null } } }
      })
    })
  },

  focusPane: (tabId, paneId) => {
    set({ tabs: mapTerminalTab(get().tabs, tabId, (tab) => ({ ...tab, focusedPaneId: paneId })) })
  },

  setFileModified: (tabId, isModified) => {
    set({
      tabs: get().tabs.map((tab) => (tab.kind === 'file' && tab.id === tabId ? { ...tab, isModified } : tab))
    })
  }
}))

useWorkspaceStore.subscribe((state, previous) => {
  if (state.tabs === previous.tabs && state.groups === previous.groups) {
    return
  }
  const groups = groupsInUse(state.tabs, state.groups)
  const tabs = arrangeTabs(state.tabs, groups)
  if (tabs !== state.tabs || groups !== state.groups) {
    useWorkspaceStore.setState({ tabs, groups })
  }
})

useWorkspaceStore.subscribe((state, previous) => {
  if (state.split === null || (state.tabs === previous.tabs && state.activeTabId === previous.activeTabId)) {
    return
  }
  const projectPath = useProjectsStore.getState().activeProjectPath
  const isInProject = (tabId: string | null) => {
    const tab = state.tabs.find((candidate) => candidate.id === tabId)
    return tab !== undefined && belongsToProject(tab, projectPath)
  }
  const split = splitAfterChange({
    split: state.split,
    tabs: state.tabs,
    previousActiveTabId: previous.activeTabId,
    activeTabId: state.activeTabId,
    isSameProject: isInProject(state.activeTabId) && isInProject(state.split.first)
  })
  if (split !== state.split) {
    useWorkspaceStore.setState({ split })
  }
})
