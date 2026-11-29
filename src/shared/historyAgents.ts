export const HISTORY_AGENTS = ['claude', 'codex', 'opencode', 'kilo', 'pi', 'omp', 'freebuff', 'gemini'] as const

export type HistoryAgent = (typeof HISTORY_AGENTS)[number]

export function historyAgentOf(value: unknown): HistoryAgent | null {
  return HISTORY_AGENTS.find((agent) => agent === value) ?? null
}
