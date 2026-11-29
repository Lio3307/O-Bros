import type { HistoryAgent } from '../../../shared/historyAgents'
import type { SessionMessage } from '../../../shared/types'
import type { ReadMessages } from './transcriptLines'

export const TRANSCRIPT_EXTENSION = '.jsonl'
export const MAX_TITLE_LENGTH = 80
export const MAX_HEADER_LINES = 500

export interface TranscriptFile {
  filePath: string
  sizeBytes: number
  modifiedAt: number
}

export interface TranscriptHeader {
  sessionId: string
  title: string
  projectPath: string | null
}

export interface TranscriptFormat {
  provider: HistoryAgent
  transcriptsFolderName: string
  folderDepthToTranscripts: number
  isTranscriptFile: (fileName: string) => boolean
  isAppendOnly: boolean
  fileMightHold?: (filePath: string, sessionId: string) => boolean
  canDelete: boolean
  readHeader: (filePath: string) => Promise<TranscriptHeader>
  readMessagesFrom: (filePath: string, startByte: number) => Promise<ReadMessages>
}

export async function readAllMessages(format: TranscriptFormat, filePath: string): Promise<SessionMessage[]> {
  return (await format.readMessagesFrom(filePath, 0)).messages
}

export function fileNameHolds(filePath: string, sessionId: string): boolean {
  return filePath.includes(sessionId)
}

export function isJsonLinesFile(fileName: string): boolean {
  return fileName.endsWith(TRANSCRIPT_EXTENSION)
}
