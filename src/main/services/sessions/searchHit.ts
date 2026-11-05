import { findIgnoringCase, makeSnippet } from '../../../shared/searchSnippet'
import type { SessionMessage, SessionSearchHit, SessionSummary } from '../../../shared/types'

export async function hitIn(messages: SessionMessage[], query: string, summarize: () => Promise<SessionSummary>): Promise<SessionSearchHit | null> {
  for (const message of messages) {
    const matchIndex = findIgnoringCase(message.text, query)
    if (matchIndex !== -1) {
      return { ...(await summarize()), snippet: makeSnippet(message.text, matchIndex, query.length) }
    }
  }
  return null
}
