import type { SessionMessage, SessionPage, SessionSummary } from '../../../shared/types'
import type { HistoryCandidate } from './historyReader'
import { listAllCandidates, readerOf } from './historyReaders'

const SUMMARIES_AT_ONCE = 50

async function summarizeAFewAtATime(candidates: HistoryCandidate[]): Promise<SessionSummary[]> {
  const summaries: SessionSummary[] = []
  for (let start = 0; start < candidates.length; start += SUMMARIES_AT_ONCE) {
    summaries.push(...(await Promise.all(candidates.slice(start, start + SUMMARIES_AT_ONCE).map((candidate) => candidate.summarize()))))
  }
  return summaries
}

export async function listSessions(limit: number): Promise<SessionPage> {
  const candidates = await listAllCandidates()
  return {
    sessions: await summarizeAFewAtATime(candidates.slice(0, limit)),
    total: candidates.length,
    totalBytes: candidates.reduce((sum, candidate) => sum + candidate.sizeBytes, 0)
  }
}

export function readSession(key: string): Promise<SessionMessage[]> {
  return readerOf(key).readMessages(key)
}
