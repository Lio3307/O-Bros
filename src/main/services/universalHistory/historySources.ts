import { listSourceFiles, readAllSessionSources } from '../sessions/sessionSources'
import type { HistorySource } from './historySync'

export async function historySources(): Promise<HistorySource[]> {
  const files = await listSourceFiles(await readAllSessionSources())
  return files.map((file) => ({
    agent: file.source.format.provider,
    filePath: file.filePath,
    modifiedAt: file.modifiedAt,
    sizeBytes: file.sizeBytes,
    isAppendOnly: file.source.format.isAppendOnly,
    readHeader: file.source.format.readHeader,
    readMessagesFrom: file.source.format.readMessagesFrom
  }))
}
