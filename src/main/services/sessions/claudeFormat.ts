import type { SessionMessage } from '../../../shared/types'
import { isJsonLinesFile, type TranscriptFormat } from './transcriptFormat'
import { readTranscriptHeader, type SessionFacts } from './transcriptHeader'
import { readMessagesFrom } from './transcriptLines'
import { extractText, isReadableUserText, type ContentBlock } from './transcriptText'

interface ClaudeLine {
  type?: string
  cwd?: string
  message?: { content?: string | ContentBlock[] }
}

const TEXT_BLOCK_TYPES = ['text']
const IGNORED_USER_PREFIXES = ['<']

function factsAfter(line: ClaudeLine, known: SessionFacts): SessionFacts {
  return { ...known, projectPath: known.projectPath ?? line.cwd ?? null }
}

function readableUserText(line: ClaudeLine): string | null {
  const text = line.type === 'user' ? extractText(line.message?.content, TEXT_BLOCK_TYPES).trim() : ''
  return isReadableUserText(text, IGNORED_USER_PREFIXES) ? text : null
}

function messageOf(line: ClaudeLine): SessionMessage | null {
  if (line.type !== 'user' && line.type !== 'assistant') {
    return null
  }
  const text = extractText(line.message?.content, TEXT_BLOCK_TYPES).trim()
  return text.length > 0 ? { role: line.type, text } : null
}

export const claudeFormat: TranscriptFormat = {
  provider: 'claude',
  transcriptsFolderName: 'projects',
  folderDepthToTranscripts: 1,
  isTranscriptFile: isJsonLinesFile,
  isAppendOnly: true,
  canDelete: true,
  readHeader: (filePath) => readTranscriptHeader(filePath, factsAfter, readableUserText),
  readMessagesFrom: (filePath, startByte) => readMessagesFrom(filePath, startByte, messageOf)
}
