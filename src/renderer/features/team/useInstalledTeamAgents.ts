import { useLoaded } from '../../ui/helpers/useLoaded'
import { useMemo } from 'react'
import { programOf } from '../../../shared/agentLaunchers'
import type { TeamAgentOption } from '../../../shared/teamAgents'

export function useInstalledTeamAgents(): TeamAgentOption[] | null {
  const [agents] = useLoaded(() => window.api.wot.agents(), [])

  return useMemo(() => agents?.filter((agent) => agent.isInstalled) ?? null, [agents])
}

export function exampleAgentName(agents: TeamAgentOption[] | null, position: number): string {
  if (agents === null || agents.length === 0) {
    return 'another agent'
  }
  return programOf(agents[position % agents.length].command).toLowerCase()
}
