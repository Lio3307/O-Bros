import type { TeamMemberState } from '../../../shared/types'
import { AGENT_STATE_LABELS, toneOfAgentState } from './agentState'
import { Spinner } from '../atoms/Spinner'
import { StatusDot } from '../atoms/StatusDot'

export function AgentStateBadge({ state, label }: { state: TeamMemberState | null; label?: string }) {
  if (state === null) {
    return (
      <span className="status-label muted" title="O-BROS is reading this terminal to tell whether the agent is working or done">
        <Spinner size={10} />
        Checking…
      </span>
    )
  }
  const tone = toneOfAgentState(state)
  return (
    <span className={tone === 'danger' ? 'status-label status-label-danger' : 'status-label'}>
      <StatusDot tone={tone} isPulsing={state === 'working'} />
      {label ?? AGENT_STATE_LABELS[state]}
    </span>
  )
}
