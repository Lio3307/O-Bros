import { isAbsolute } from 'node:path'
import { accountToRef } from '../../../shared/accounts'
import type { SessionSearchHit, SessionSummary } from '../../../shared/types'
import { forgetHeadersExcept, readHeaderOf } from './headerCache'
import type { HistoryCandidate, HistoryReader } from './historyReader'
import { hitIn } from './searchHit'
import { abilitiesOf } from './sessionAbilities'
import { findSourceOf, listSourceFiles, readAllSessionSources, type SourceFile } from './sessionSources'
import { fileNameHolds, readAllMessages } from './transcriptFormat'

const MAX_SEARCHED_FILE_BYTES = 30 * 1024 * 1024
const FILES_PER_BATCH = 4

export async function summarizeSessionFile(file: SourceFile): Promise<SessionSummary> {
  const header = await readHeaderOf(file, file.source.format.readHeader)
  const { format, account } = file.source
  return {
    filePath: file.filePath,
    sessionId: header.sessionId,
    provider: format.provider,
    account: account === null ? null : accountToRef(account),
    title: header.title,
    projectPath: header.projectPath,
    lastActiveAt: file.modifiedAt,
    sizeBytes: file.sizeBytes,
    teamMemberName: null,
    abilities: await abilitiesOf(format.provider, header.sessionId, { canDelete: format.canDelete, canContinue: true })
  }
}

function candidateOf(file: SourceFile): HistoryCandidate {
  return {
    key: file.filePath,
    agent: file.source.format.provider,
    lastActiveAt: file.modifiedAt,
    sizeBytes: file.sizeBytes,
    mightBe: (sessionId) => (file.source.format.fileMightHold ?? fileNameHolds)(file.filePath, sessionId),
    summarize: () => summarizeSessionFile(file)
  }
}

async function findInFile(file: SourceFile, query: string): Promise<SessionSearchHit | null> {
  return hitIn(await readAllMessages(file.source.format, file.filePath), query, () => summarizeSessionFile(file))
}

export const transcriptFileHistory: HistoryReader = {
  owns: (key) => isAbsolute(key),

  listCandidates: async () => {
    const files = await listSourceFiles(await readAllSessionSources())
    forgetHeadersExcept(files)
    return files.map(candidateOf)
  },

  readMessages: async (key) => readAllMessages(findSourceOf(await readAllSessionSources(), key).format, key),

  search: async (query, maxHits) => {
    const files = (await listSourceFiles(await readAllSessionSources()))
      .filter((file) => file.sizeBytes <= MAX_SEARCHED_FILE_BYTES)
      .sort((first, second) => second.modifiedAt - first.modifiedAt)
    const hits: SessionSearchHit[] = []
    for (let start = 0; start < files.length && hits.length < maxHits; start += FILES_PER_BATCH) {
      const found = await Promise.all(files.slice(start, start + FILES_PER_BATCH).map((file) => findInFile(file, query).catch(() => null)))
      hits.push(...found.filter((hit): hit is SessionSearchHit => hit !== null))
    }
    return hits
  }
}
