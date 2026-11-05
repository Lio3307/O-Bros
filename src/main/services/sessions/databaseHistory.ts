import type { HistoryAgent } from '../../../shared/historyAgents'
import type { SessionSearchHit, SessionSummary } from '../../../shared/types'
import type { HistoryReader } from './historyReader'
import type { DatabaseSession, OpenCodeFamilyDatabase } from './openCodeDatabase'
import { likePatternOf } from './openCodeFormat'
import { hitIn } from './searchHit'
import { abilitiesOf } from './sessionAbilities'

const READ_ONLY = { canDelete: false, canContinue: false }

export function databaseHistory(agent: HistoryAgent, database: OpenCodeFamilyDatabase): HistoryReader {
  const keyPrefix = `${agent}-session:`

  async function summarize(session: DatabaseSession): Promise<SessionSummary> {
    return {
      filePath: keyPrefix + session.id,
      sessionId: session.id,
      provider: agent,
      account: null,
      title: session.title,
      projectPath: session.directory,
      lastActiveAt: session.updatedAt,
      sizeBytes: session.sizeBytes,
      teamMemberName: null,
      abilities: await abilitiesOf(agent, session.id, READ_ONLY)
    }
  }

  return {
    owns: (key) => key.startsWith(keyPrefix),

    listCandidates: async () =>
      (await database.listSessions()).map((session) => ({
        key: keyPrefix + session.id,
        agent,
        lastActiveAt: session.updatedAt,
        sizeBytes: session.sizeBytes,
        mightBe: (sessionId) => session.id === sessionId,
        summarize: () => summarize(session)
      })),

    readMessages: (key) => database.readMessages(key.slice(keyPrefix.length)),

    search: async (query, maxHits) => {
      const sessions = await database.listSessions()
      const matches = await database.readMatches(
        sessions.map((session) => session.id),
        likePatternOf(query),
        maxHits
      )
      const found = await Promise.all(
        sessions.filter((session) => matches.has(session.id)).map((session) => hitIn(matches.get(session.id) ?? [], query, () => summarize(session)))
      )
      return found.filter((hit): hit is SessionSearchHit => hit !== null)
    }
  }
}
