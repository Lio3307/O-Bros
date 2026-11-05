import { basename } from 'node:path'
import type { HistoryAgent } from '../../../shared/historyAgents'
import type { SessionMessage } from '../../../shared/types'
import { isJsonLinesFile, MAX_HEADER_LINES, MAX_TITLE_LENGTH, TRANSCRIPT_EXTENSION, type TranscriptFormat, type TranscriptHeader } from './transcriptFormat'
import { readMessagesFrom, readTranscriptLines } from './transcriptLines'
import { extractText, isReadableUserText, type ContentBlock } from './transcriptText'

interface PiLine {
  type?: string
  id?: string
  cwd?: string
  message?: { role?: string; content?: string | ContentBlock[] }
}

const TEXT_BLOCK_TYPES = ['text']
const IGNORED_USER_PREFIXES = ['<']

function messageOf(line: PiLine): SessionMessage | null {
  const role = line.message?.role
  if (line.type !== 'message' || (role !== 'user' && role !== 'assistant')) {
    return null
  }
  const text = extractText(line.message?.content, TEXT_BLOCK_TYPES).trim()
  if (role === 'user' && !isReadableUserText(text, IGNORED_USER_PREFIXES)) {
    return null
  }
  return text.length > 0 ? { role, text } : null
}

async function readHeader(filePath: string): Promise<TranscriptHeader> {
  let sessionId = basename(filePath, TRANSCRIPT_EXTENSION)
  let projectPath: string | null = null
  for await (const line of readTranscriptLines<PiLine>(filePath, MAX_HEADER_LINES)) {
    if (line.type === 'session') {
      sessionId = line.id ?? sessionId
      projectPath = line.cwd ?? null
    }
    const message = messageOf(line)
    if (message?.role === 'user') {
      return { sessionId, title: message.text.slice(0, MAX_TITLE_LENGTH), projectPath }
    }
  }
  return { sessionId, title: 'Untitled session', projectPath }
}

function readMessagesFromByte(filePath: string, startByte: number) {
  return readMessagesFrom(filePath, startByte, messageOf)
}

async function readMessages(filePath: string): Promise<SessionMessage[]> {
  return (await readMessagesFromByte(filePath, 0)).messages
}

export function piFamilyFormat(agent: HistoryAgent): TranscriptFormat {
  return {
    provider: agent,
    transcriptsFolderName: 'sessions',
    folderDepthToTranscripts: 1,
    isTranscriptFile: isJsonLinesFile,
    isAppendOnly: true,
    canDelete: true,
    readHeader,
    readMessages,
    readMessagesFrom: readMessagesFromByte
  }
}
