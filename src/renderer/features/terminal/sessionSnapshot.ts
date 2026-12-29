import type { AccountRef } from '../../../shared/types'
import type { FileTab, TerminalPaneInfo, TerminalTab, WorkspaceTab } from '../../state/workspaceStore'
import { clampSplitRatio, DEFAULT_SPLIT_RATIO, listPaneIds, type PaneLayout } from './paneTree'
import type { TabGroup } from './tabGroups'
import type { WorkspaceSplit } from './workspaceSplit'
import { isRecord } from '../../../shared/isRecord'
import { programOf } from '../../../shared/agentLaunchers'

export interface SessionSnapshot {
  tabs: WorkspaceTab[]
  groups: TabGroup[]
  activeTabId: string | null
  split: WorkspaceSplit | null
}

type JsonRecord = Record<string, unknown>

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function toAccount(value: unknown): AccountRef | null {
  if (!isRecord(value) || typeof value.configDir !== 'string') {
    return null
  }
  if (value.provider !== 'claude' && value.provider !== 'codex') {
    return null
  }
  return { provider: value.provider, configDir: value.configDir }
}

function toAccounts(pane: JsonRecord): AccountRef[] {
  const saved: unknown[] = Array.isArray(pane.accounts) ? pane.accounts : [pane.account]
  return saved.map(toAccount).filter((account) => account !== null)
}

function toLayout(value: unknown): PaneLayout | null {
  if (!isRecord(value)) {
    return null
  }
  if (value.kind === 'pane') {
    return typeof value.paneId === 'string' ? { kind: 'pane', paneId: value.paneId } : null
  }
  const direction = value.direction
  if (value.kind !== 'split' || (direction !== 'horizontal' && direction !== 'vertical')) {
    return null
  }
  const first = toLayout(value.first)
  const second = toLayout(value.second)
  if (first === null || second === null) {
    return null
  }
  const ratio = typeof value.ratio === 'number' ? clampSplitRatio(value.ratio) : undefined
  return ratio === undefined ? { kind: 'split', direction, first, second } : { kind: 'split', direction, ratio, first, second }
}

function toPane(value: unknown): TerminalPaneInfo | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string' || !isNullableString(value.cwd)) {
    return null
  }
  const agentCommand = typeof value.agentCommand === 'string' ? value.agentCommand : typeof value.startCommand === 'string' ? value.startCommand : null
  const pane: TerminalPaneInfo = { id: value.id, title: value.title, cwd: value.cwd, accounts: toAccounts(value), startCommand: null, agentCommand, isAgentRunning: false }
  if (value.hasAgentEnded === true) {
    return { ...pane, agentCommand: null }
  }
  return {
    ...pane,
    ...(typeof value.conversationId === 'string' && value.conversationId !== '' ? { conversationId: value.conversationId } : {}),
    ...(typeof value.agentSince === 'number' ? { agentSince: value.agentSince } : {})
  }
}

function isAgentProgramName(title: string, panes: TerminalPaneInfo[]): boolean {
  return panes.some((pane) => pane.agentCommand !== null && programOf(pane.agentCommand).toLowerCase() === title.toLowerCase())
}

function toTerminalTab(value: JsonRecord): TerminalTab | null {
  const layout = toLayout(value.layout)
  if (layout === null || !isRecord(value.panes) || typeof value.focusedPaneId !== 'string') {
    return null
  }
  const panes: Record<string, TerminalPaneInfo> = {}
  for (const paneId of listPaneIds(layout)) {
    const pane = toPane(value.panes[paneId])
    if (pane === null) {
      return null
    }
    panes[paneId] = pane
  }
  const focusedPaneId = value.focusedPaneId in panes ? value.focusedPaneId : listPaneIds(layout)[0]
  const title = value.title as string
  return {
    kind: 'terminal',
    id: value.id as string,
    title,
    isTitleFromAgent: typeof value.isTitleFromAgent === 'boolean' ? value.isTitleFromAgent : isAgentProgramName(title, Object.values(panes)),
    hasNumberTitle: value.hasNumberTitle === true,
    cwd: isNullableString(value.cwd) ? value.cwd : null,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : Date.now(),
    layout,
    panes,
    focusedPaneId,
    ...(typeof value.groupId === 'string' ? { groupId: value.groupId } : {}),
    ...(value.isPinned === true ? { isPinned: true } : {})
  }
}

function toFileTab(value: JsonRecord): FileTab | null {
  if (typeof value.path !== 'string') {
    return null
  }
  return { kind: 'file', id: value.id as string, title: value.title as string, path: value.path, isModified: false }
}

function toTab(value: unknown): WorkspaceTab | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string') {
    return null
  }
  if (value.kind === 'terminal') {
    return toTerminalTab(value)
  }
  return value.kind === 'file' ? toFileTab(value) : null
}

function toGroups(value: unknown): TabGroup[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((group: unknown) =>
    isRecord(group) && typeof group.id === 'string' && typeof group.name === 'string'
      ? [{ id: group.id, name: group.name, isPinned: group.isPinned === true, isCollapsed: group.isCollapsed === true }]
      : []
  )
}

function toSplit(value: unknown, tabs: WorkspaceTab[]): WorkspaceSplit | null {
  if (!isRecord(value) || (value.direction !== 'horizontal' && value.direction !== 'vertical')) {
    return null
  }
  const isOpenTab = (tabId: unknown) => tabs.some((tab) => tab.id === tabId)
  if (!isOpenTab(value.first) || !isOpenTab(value.second) || value.first === value.second) {
    return null
  }
  const ratio = typeof value.ratio === 'number' ? clampSplitRatio(value.ratio) : DEFAULT_SPLIT_RATIO
  return { first: value.first as string, second: value.second as string, direction: value.direction, ratio }
}

export function serializeSession(snapshot: SessionSnapshot): string {
  return JSON.stringify(snapshot)
}

export function parseSession(raw: string | null): SessionSnapshot | null {
  if (raw === null) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || !Array.isArray(parsed.tabs)) {
      return null
    }
    const tabs = parsed.tabs.map(toTab).filter((tab): tab is WorkspaceTab => tab !== null)
    const activeTabId = tabs.some((tab) => tab.id === parsed.activeTabId) ? (parsed.activeTabId as string) : null
    return { tabs, groups: toGroups(parsed.groups), activeTabId: activeTabId ?? tabs[0]?.id ?? null, split: toSplit(parsed.split, tabs) }
  } catch {
    return null
  }
}
