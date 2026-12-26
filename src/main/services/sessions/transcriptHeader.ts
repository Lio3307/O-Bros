import { basename } from 'node:path'
import type { SessionMessage } from '../../../shared/types'
import { MAX_HEADER_LINES, MAX_TITLE_LENGTH, TRANSCRIPT_EXTENSION, type TranscriptHeader } from './transcriptFormat'
import { readTranscriptLines } from './transcriptLines'

export type SessionFacts = Pick<TranscriptHeader, 'sessionId' | 'projectPath'>

export function userTextOf(message: SessionMessage | null): string | null {
  return message?.role === 'user' ? message.text : null
}

export async function readTranscriptHeader<Line>(
  filePath: string,
  factsAfter: (line: Line, known: SessionFacts) => SessionFacts,
  firstUserText: (line: Line) => string | null
): Promise<TranscriptHeader> {
  let facts: SessionFacts = { sessionId: basename(filePath, TRANSCRIPT_EXTENSION), projectPath: null }
  for await (const line of readTranscriptLines<Line>(filePath, MAX_HEADER_LINES)) {
    facts = factsAfter(line, facts)
    const text = firstUserText(line)
    if (text !== null) {
      return { ...facts, title: text.slice(0, MAX_TITLE_LENGTH) }
    }
  }
  return { ...facts, title: 'Untitled session' }
}
