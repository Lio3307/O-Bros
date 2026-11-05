import type { LiveAgent } from '../../../../shared/activity'
import type { AgentStatus } from '../../../../shared/agentStatus'
import type { TeamMemberState } from '../../../../shared/types'

export const CHECKING_MS = 5000

const STATE_OF_STATUS: Record<AgentStatus, TeamMemberState> = {
  starting: 'starting',
  working: 'working',
  asking: 'waiting',
  done: 'idle',
  ready: 'idle'
}

export function shownStateOf(agent: LiveAgent, status: AgentStatus | undefined, now: number): TeamMemberState | null {
  if (agent.isTeamMember) {
    return agent.state
  }
  if (status !== undefined) {
    return STATE_OF_STATUS[status]
  }
  return now - agent.startedAt < CHECKING_MS ? null : agent.state
}
