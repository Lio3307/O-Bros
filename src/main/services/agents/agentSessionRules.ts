import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseAgentSessionRules, type AgentSessionRule } from '../../../shared/agentSessions'

const RULES_PATH = join(__dirname, '../../resources/agents/agent-sessions.json')

export async function loadAgentSessionRules(): Promise<AgentSessionRule[]> {
  try {
    return parseAgentSessionRules(JSON.parse(await readFile(RULES_PATH, 'utf8')))
  } catch {
    return []
  }
}
