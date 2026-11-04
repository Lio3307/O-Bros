import { create } from 'zustand'
import { sessionRuleFor, type AgentSessionRule } from '../../shared/agentSessions'

interface AgentSessionRulesState {
  rules: AgentSessionRule[]
  load: () => Promise<AgentSessionRule[]>
}

let loading: Promise<AgentSessionRule[]> | null = null

export const useAgentSessionRulesStore = create<AgentSessionRulesState>()((set) => ({
  rules: [],

  load: () => {
    loading ??= window.api.agents
      .sessionRules()
      .catch(() => [])
      .then((rules) => {
        set({ rules })
        return rules
      })
    return loading
  }
}))

export async function loadSessionRuleFor(command: string): Promise<AgentSessionRule | null> {
  return sessionRuleFor(command, await useAgentSessionRulesStore.getState().load())
}
