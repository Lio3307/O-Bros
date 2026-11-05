import { findIgnoringCase, makeSnippet } from '../../../shared/searchSnippet'
import type { SessionMessage, SessionSearchHit, SessionSummary } from '../../../shared/types'
import { likePatternOf } from './openCodeFormat'
import { listOpenCodeSessions, readOpenCodeMatches } from './openCodeSessions'
import { summarizeOpenCodeSession, summarizeSessionFile } from './sessionLibrary'
import { listSourceFiles, readSessionSources, type SourceFile } from './sessionSources'

const MAX_HITS = 30
const MAX_SEARCHED_FILE_BYTES = 30 * 1024 * 1024
const MIN_QUERY_LENGTH = 2
const FILES_PER_BATCH = 4

function hitIn(messages: SessionMessage[], query: string, summary: () => Promise<SessionSummary>): Promise<SessionSearchHit | null> {
  for (const message of messages) {
    const matchIndex = findIgnoringCase(message.text, query)
    if (matchIndex !== -1) {
      return summary().then((found) => ({ ...found, snippet: makeSnippet(message.text, matchIndex, query.length) }))
    }
  }
  return Promise.resolve(null)
}

async function findInFile(file: SourceFile, query: string): Promise<SessionSearchHit | null> {
  return hitIn(await file.source.format.readMessages(file.filePath), query, () => summarizeSessionFile(file))
}

async function searchFiles(query: string): Promise<SessionSearchHit[]> {
  const files = (await listSourceFiles(await readSessionSources()))
    .filter((file) => file.sizeBytes <= MAX_SEARCHED_FILE_BYTES)
    .sort((first, second) => second.modifiedAt - first.modifiedAt)
  const hits: SessionSearchHit[] = []
  for (let start = 0; start < files.length && hits.length < MAX_HITS; start += FILES_PER_BATCH) {
    const batch = files.slice(start, start + FILES_PER_BATCH)
    const found = await Promise.all(batch.map((file) => findInFile(file, query).catch(() => null)))
    hits.push(...found.filter((hit): hit is SessionSearchHit => hit !== null))
  }
  return hits
}

async function searchOpenCode(query: string): Promise<SessionSearchHit[]> {
  const sessions = await listOpenCodeSessions()
  const matches = await readOpenCodeMatches(sessions.map((session) => session.id), likePatternOf(query), MAX_HITS)
  const found = await Promise.all(
    sessions.filter((session) => matches.has(session.id)).map((session) => hitIn(matches.get(session.id) ?? [], query, () => Promise.resolve(summarizeOpenCodeSession(session))))
  )
  return found.filter((hit): hit is SessionSearchHit => hit !== null)
}

export async function searchSessions(rawQuery: string): Promise<SessionSearchHit[]> {
  const query = rawQuery.trim()
  if (query.length < MIN_QUERY_LENGTH) {
    return []
  }
  const [fileHits, openCodeHits] = await Promise.all([searchFiles(query), searchOpenCode(query).catch(() => [])])
  return [...fileHits, ...openCodeHits].sort((first, second) => second.lastActiveAt - first.lastActiveAt).slice(0, MAX_HITS)
}
