import type { SessionSearchHit } from '../../../shared/types'
import { HISTORY_READERS } from './historyReaders'

const MAX_HITS = 30
const MIN_QUERY_LENGTH = 2

export async function searchSessions(rawQuery: string): Promise<SessionSearchHit[]> {
  const query = rawQuery.trim()
  if (query.length < MIN_QUERY_LENGTH) {
    return []
  }
  const perReader: SessionSearchHit[][] = await Promise.all(HISTORY_READERS.map((reader) => reader.search(query, MAX_HITS).catch(() => [])))
  return perReader
    .flat()
    .sort((first, second) => second.lastActiveAt - first.lastActiveAt)
    .slice(0, MAX_HITS)
}
