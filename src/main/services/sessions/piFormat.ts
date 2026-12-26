import type { HistoryAgent } from '../../../shared/historyAgents'
import type { SessionMessage } from '../../../shared/types'
import { isJsonLinesFile, type TranscriptFormat } from './transcriptFormat'
import { readTranscriptHeader, type SessionFacts, userTextOf } from './transcriptHeader'
import { readMessagesFrom } from './transcriptLines'
import { conversationMessage, type ContentBlock } from './transcriptText'

interface PiLine {
  type?: string
  id?: string
  cwd?: string
  message?: { role?: string; content?: string | ContentBlock[] }
}

const TEXT_BLOCK_TYPES = ['text']
const IGNORED_USER_PREFIXES = ['<']

function messageOf(line: PiLine): SessionMessage | null {
  return line.type === 'message' ? conversationMessage(line.message?.role, line.message?.content, TEXT_BLOCK_TYPES, IGNORED_USER_PREFIXES) : null
}

function factsAfter(line: PiLine, known: SessionFacts): SessionFacts {
  return line.type === 'session' ? { sessionId: line.id ?? known.sessionId, projectPath: line.cwd ?? null } : known
}

export function piFamilyFormat(agent: HistoryAgent): TranscriptFormat {
  return {
    provider: agent,
    transcriptsFolderName: 'sessions',
    folderDepthToTranscripts: 1,
    isTranscriptFile: isJsonLinesFile,
    isAppendOnly: true,
    canDelete: true,
    readHeader: (filePath) => readTranscriptHeader(filePath, factsAfter, (line) => userTextOf(messageOf(line))),
    readMessagesFrom: (filePath, startByte) => readMessagesFrom(filePath, startByte, messageOf)
  }
}
