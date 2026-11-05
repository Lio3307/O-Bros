import type { HistoryAgent } from '../../../shared/historyAgents'
import type { SessionMessage, SessionSearchHit, SessionSummary } from '../../../shared/types'

export interface HistoryCandidate {
  key: string
  agent: HistoryAgent
  lastActiveAt: number
  sizeBytes: number
  mightBe: (sessionId: string) => boolean
  summarize: () => Promise<SessionSummary>
}

export interface HistoryReader {
  owns: (key: string) => boolean
  listCandidates: () => Promise<HistoryCandidate[]>
  readMessages: (key: string) => Promise<SessionMessage[]>
  search: (query: string, maxHits: number) => Promise<SessionSearchHit[]>
}
