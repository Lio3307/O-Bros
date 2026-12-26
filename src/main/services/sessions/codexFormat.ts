import type { SessionMessage } from '../../../shared/types'
import { isJsonLinesFile, type TranscriptFormat } from './transcriptFormat'
import { readTranscriptHeader, type SessionFacts, userTextOf } from './transcriptHeader'
import { readMessagesFrom } from './transcriptLines'
import { conversationMessage, type ContentBlock } from './transcriptText'

interface CodexLine {
  type?: string
  payload?: {
    id?: string
    cwd?: string
    type?: string
    role?: string
    content?: string | ContentBlock[]
  }
}

const TEXT_BLOCK_TYPES = ['input_text', 'output_text']
const IGNORED_USER_PREFIXES = ['<', '# AGENTS.md']

function readableMessage(line: CodexLine): SessionMessage | null {
  const payload = line.payload
  return line.type === 'response_item' && payload?.type === 'message' ? conversationMessage(payload.role, payload.content, TEXT_BLOCK_TYPES, IGNORED_USER_PREFIXES) : null
}

function factsAfter(line: CodexLine, known: SessionFacts): SessionFacts {
  return line.type === 'session_meta' ? { sessionId: line.payload?.id ?? known.sessionId, projectPath: line.payload?.cwd ?? null } : known
}

export const codexFormat: TranscriptFormat = {
  provider: 'codex',
  transcriptsFolderName: 'sessions',
  folderDepthToTranscripts: 3,
  isTranscriptFile: isJsonLinesFile,
  isAppendOnly: true,
  canDelete: true,
  readHeader: (filePath) => readTranscriptHeader(filePath, factsAfter, (line) => userTextOf(readableMessage(line))),
  readMessagesFrom: (filePath, startByte) => readMessagesFrom(filePath, startByte, readableMessage)
}
