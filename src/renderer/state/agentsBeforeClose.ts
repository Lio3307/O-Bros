import { delay } from '../../shared/delay'
import { pinRunningConversations } from '../features/terminal/conversationPinning'
import { isTerminalTab, useWorkspaceStore } from './workspaceStore'

const PIN_LIMIT_MS = 2000
const JUST_STARTED_MS = 3000

async function noteEndedAgents(): Promise<void> {
  const { tabs, endPaneAgent } = useWorkspaceStore.getState()
  const expected = tabs
    .filter(isTerminalTab)
    .flatMap((tab) => Object.values(tab.panes))
    .flatMap(({ id, agentCommand, isAgentRunning, agentSince }) =>
      isAgentRunning && agentCommand !== null && Date.now() - (agentSince ?? 0) > JUST_STARTED_MS ? [{ id, agentCommand }] : []
    )
  const runningIds = await window.api.pty.runningAgents(expected)
  expected.filter(({ id }) => !runningIds.includes(id)).forEach(({ id }) => endPaneAgent(id))
}

export async function rememberAgentsBeforeClose(): Promise<void> {
  await noteEndedAgents().catch(() => undefined)
  await Promise.race([pinRunningConversations().catch(() => undefined), delay(PIN_LIMIT_MS)])
}
