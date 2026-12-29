import { findTerminalPane } from '../../state/focusTerminalPane'
import { configDirOf } from '../../../shared/accounts'
import type { AgentStatus } from '../../../shared/agentStatus'
import { loadSessionRuleFor } from '../../state/agentSessionRulesStore'
import { useAgentStatusStore } from '../../state/agentStatusStore'
import { isTerminalTab, useWorkspaceStore } from '../../state/workspaceStore'
import { lastSubmitOf, turnOf } from './agentStatusTracking'

function idsOfOtherPanes(paneId: string): string[] {
  return useWorkspaceStore
    .getState()
    .tabs.filter(isTerminalTab)
    .flatMap((tab) => Object.values(tab.panes))
    .flatMap((pane) => (pane.id !== paneId && pane.conversationId !== undefined ? [pane.conversationId] : []))
}

async function pinConversationOf(paneId: string, turnStartedAt: number): Promise<void> {
  const pane = findTerminalPane(paneId)
  if (pane === null || pane.agentCommand === null || pane.cwd === null) {
    return
  }
  const rule = await loadSessionRuleFor(pane.agentCommand)
  if (rule === null || rule.transcripts === null) {
    return
  }
  if (pane.conversationId !== undefined) {
    const pinned = await window.api.history.describeConversation(rule.transcripts, pane.conversationId).catch(() => null)
    if (pinned !== null && pinned.lastActiveAt >= turnStartedAt) {
      return
    }
  }
  const found = await window.api.history
    .lastConversation(rule.transcripts, pane.cwd, turnStartedAt, idsOfOtherPanes(paneId), configDirOf(pane.accounts, rule.transcripts))
    .catch(() => null)
  if (found !== null) {
    useWorkspaceStore.getState().setPaneConversation(paneId, found.sessionId)
  }
}

function finishedPanes(statuses: Record<string, AgentStatus>, previous: Record<string, AgentStatus>): string[] {
  return Object.entries(statuses).flatMap(([paneId, status]) => (status === 'done' && previous[paneId] !== 'done' ? [paneId] : []))
}

export async function pinRunningConversations(): Promise<void> {
  const panes = useWorkspaceStore.getState().tabs.filter(isTerminalTab).flatMap((tab) => Object.values(tab.panes))
  for (const pane of panes) {
    const submittedAt = lastSubmitOf(pane.id)
    if (pane.isAgentRunning && submittedAt !== null) {
      await pinConversationOf(pane.id, submittedAt)
    }
  }
}

export function startConversationPinning(): () => void {
  return useAgentStatusStore.subscribe((state, previous) => {
    for (const paneId of finishedPanes(state.statuses, previous.statuses)) {
      const turnStartedAt = turnOf(paneId)
      if (turnStartedAt !== null) {
        void pinConversationOf(paneId, turnStartedAt)
      }
    }
  })
}
