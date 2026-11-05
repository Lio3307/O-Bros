import { homedir } from 'node:os'
import { join } from 'node:path'
import { databaseHistory } from './databaseHistory'
import type { HistoryCandidate, HistoryReader } from './historyReader'
import { openCodeFamilyDatabase } from './openCodeDatabase'
import { transcriptFileHistory } from './transcriptFileHistory'

function dataHome(): string {
  return process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share')
}

export const HISTORY_READERS: HistoryReader[] = [
  databaseHistory('opencode', openCodeFamilyDatabase(() => join(dataHome(), 'opencode', 'opencode.db'))),
  databaseHistory('kilo', openCodeFamilyDatabase(() => process.env.KILO_DB ?? join(dataHome(), 'kilo', 'kilo.db'))),
  transcriptFileHistory
]

export function readerOf(key: string): HistoryReader {
  const reader = HISTORY_READERS.find((candidate) => candidate.owns(key))
  if (reader === undefined) {
    throw new Error(`Not a known conversation: ${key}`)
  }
  return reader
}

export async function listAllCandidates(): Promise<HistoryCandidate[]> {
  const perReader = await Promise.all(HISTORY_READERS.map((reader) => reader.listCandidates().catch(() => [])))
  return perReader.flat().sort((first, second) => second.lastActiveAt - first.lastActiveAt)
}
