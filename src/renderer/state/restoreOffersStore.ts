import { create } from 'zustand'
import { configDirOf } from '../../shared/accounts'
import { commandWith, sessionRuleFor, type AgentSessionRule } from '../../shared/agentSessions'
import type { LastConversation } from '../../shared/types'
import { useAgentSessionRulesStore } from './agentSessionRulesStore'
import { findTerminalPane } from './focusTerminalPane'
import { useTerminalSettingsStore } from './terminalSettingsStore'
import { isTerminalTab, useWorkspaceStore, type TerminalPaneInfo, type WorkspaceTab } from './workspaceStore'

export type RestoreKind = 'exact' | 'latest' | 'none'

export interface RestoreOffer {
  paneId: string
  agentCommand: string
  kind: RestoreKind
  resumeCommand: string | null
  conversation: LastConversation | null
  isLooking: boolean
  isAutomatic: boolean
}

interface RestoreOffersState {
  offers: Record<string, RestoreOffer>
  offerFor: (tabs: WorkspaceTab[]) => Promise<void>
  dismiss: (paneId: string) => void
}

interface RestorablePane {
  pane: TerminalPaneInfo & { agentCommand: string; cwd: string }
  since: number
}

function restorablePanes(tabs: WorkspaceTab[]): RestorablePane[] {
  return tabs.filter(isTerminalTab).flatMap((tab) =>
    Object.values(tab.panes).flatMap((pane) =>
      pane.agentCommand === null || pane.cwd === null ? [] : [{ pane: { ...pane, agentCommand: pane.agentCommand, cwd: pane.cwd }, since: pane.agentSince ?? tab.createdAt }]
    )
  )
}

async function findConversation(rule: AgentSessionRule, { pane, since }: RestorablePane, claimedIds: string[]): Promise<LastConversation | null> {
  if (rule.transcripts === null) {
    return null
  }
  if (pane.conversationId !== undefined) {
    return window.api.history.describeConversation(rule.transcripts, pane.conversationId).catch(() => null)
  }
  return window.api.history.lastConversation(rule.transcripts, pane.cwd, since, claimedIds, configDirOf(pane.accounts, rule.transcripts)).catch(() => null)
}

async function settleOffer(rule: AgentSessionRule | null, restorable: RestorablePane, claimedIds: string[]): Promise<Partial<RestoreOffer>> {
  const { agentCommand } = restorable.pane
  if (rule?.resume != null) {
    const conversation = await findConversation(rule, restorable, claimedIds)
    const id = conversation?.sessionId ?? (rule.transcripts === null ? restorable.pane.conversationId : undefined)
    if (id !== undefined) {
      claimedIds.push(id)
      return { kind: 'exact', conversation, resumeCommand: commandWith(agentCommand, rule.resume, id) }
    }
  }
  if (rule?.continueLast != null && rule.transcripts === null) {
    return { kind: 'latest', resumeCommand: commandWith(agentCommand, rule.continueLast) }
  }
  return { kind: 'none' }
}

function firstLook(restorable: RestorablePane, isAutomatic: boolean): RestoreOffer {
  return { paneId: restorable.pane.id, agentCommand: restorable.pane.agentCommand, kind: 'none', resumeCommand: null, conversation: null, isLooking: true, isAutomatic }
}

export const useRestoreOffersStore = create<RestoreOffersState>()((set, get) => ({
  offers: {},

  offerFor: async (tabs) => {
    const afterRestart = useTerminalSettingsStore.getState().afterRestart
    if (afterRestart === 'plain') {
      return
    }
    const panes = restorablePanes(tabs)
    set({ offers: Object.fromEntries(panes.map((restorable) => [restorable.pane.id, firstLook(restorable, afterRestart === 'resume')])) })
    const rules = await useAgentSessionRulesStore.getState().load()
    const claimedIds = panes.flatMap(({ pane }) => (pane.conversationId === undefined ? [] : [pane.conversationId]))
    for (const restorable of panes) {
      const settled = await settleOffer(sessionRuleFor(restorable.pane.agentCommand, rules), restorable, claimedIds)
      const current = get().offers[restorable.pane.id]
      if (current !== undefined) {
        set({ offers: { ...get().offers, [restorable.pane.id]: { ...current, ...settled, isLooking: false } } })
      }
    }
  },

  dismiss: (paneId) => {
    const { [paneId]: _dismissed, ...rest } = get().offers
    set({ offers: rest })
  }
}))

export function keepPlainTerminal(paneId: string): void {
  useWorkspaceStore.getState().forgetPaneAgent(paneId)
}

export function noteAgentResumed(offer: RestoreOffer): void {
  useWorkspaceStore.getState().startPaneAgent(offer.paneId, offer.conversation?.sessionId ?? findTerminalPane(offer.paneId)?.conversationId)
}

export function noteAgentStartedNew(paneId: string, conversationId: string | undefined): void {
  useWorkspaceStore.getState().startPaneAgent(paneId, conversationId)
}
