import { commandWith, sessionRuleFor, type AgentSessionRule } from '../../../shared/agentSessions'
import type { HistoryAgent } from '../../../shared/historyAgents'
import type { SessionAbilities } from '../../../shared/types'
import { loadAgentSessionRules } from '../agents/agentSessionRules'

let rulesLoad: Promise<AgentSessionRule[]> | null = null

export interface StorageAbilities {
  canDelete: boolean
  canContinue: boolean
}

export async function abilitiesOf(agent: HistoryAgent, sessionId: string, storage: StorageAbilities): Promise<SessionAbilities> {
  rulesLoad ??= loadAgentSessionRules()
  const rule = sessionRuleFor(agent, await rulesLoad)
  return { resumeCommand: rule?.resume == null ? null : commandWith(agent, rule.resume, sessionId), ...storage }
}
