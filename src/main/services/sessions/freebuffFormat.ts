import { readFile } from 'node:fs/promises'
import { basename, dirname } from 'node:path'
import { isRecord } from '../../../shared/isRecord'
import type { SessionMessage } from '../../../shared/types'
import { MAX_TITLE_LENGTH, type TranscriptFormat, type TranscriptHeader } from './transcriptFormat'
import type { ReadMessages } from './transcriptLines'
import { isReadableUserText } from './transcriptText'

const CHAT_FILE_NAME = 'chat-messages.json'
const ROLE_OF_VARIANT: Record<string, SessionMessage['role']> = { user: 'user', ai: 'assistant' }
const IGNORED_USER_PREFIXES = ['<']

function blockTextOf(blocks: unknown): string {
  if (!Array.isArray(blocks)) {
    return ''
  }
  return blocks
    .filter((block) => isRecord(block) && block.type === 'text' && typeof block.content === 'string')
    .map((block) => (block as { content: string }).content)
    .join('\n')
}

export function freebuffMessageOf(entry: unknown): SessionMessage | null {
  if (!isRecord(entry) || typeof entry.variant !== 'string') {
    return null
  }
  const role = ROLE_OF_VARIANT[entry.variant]
  if (role === undefined) {
    return null
  }
  const content = typeof entry.content === 'string' ? entry.content.trim() : ''
  const text = content === '' ? blockTextOf(entry.blocks).trim() : content
  if (role === 'user' && !isReadableUserText(text, IGNORED_USER_PREFIXES)) {
    return null
  }
  return text.length > 0 ? { role, text } : null
}

async function readChat(filePath: string): Promise<{ messages: SessionMessage[]; sizeBytes: number }> {
  const text = await readFile(filePath, 'utf8')
  const entries: unknown = JSON.parse(text)
  const messages = Array.isArray(entries) ? entries.flatMap((entry) => freebuffMessageOf(entry) ?? []) : []
  return { messages, sizeBytes: Buffer.byteLength(text) }
}

async function readHeader(filePath: string): Promise<TranscriptHeader> {
  const sessionId = basename(dirname(filePath))
  const { messages } = await readChat(filePath).catch(() => ({ messages: [] }))
  const firstUser = messages.find((message) => message.role === 'user')
  return { sessionId, title: firstUser === undefined ? 'Untitled session' : firstUser.text.slice(0, MAX_TITLE_LENGTH), projectPath: null }
}

async function readMessages(filePath: string): Promise<SessionMessage[]> {
  return (await readChat(filePath)).messages
}

async function readMessagesFrom(filePath: string): Promise<ReadMessages> {
  const { messages, sizeBytes } = await readChat(filePath)
  return { messages, endByte: sizeBytes }
}

export const freebuffFormat: TranscriptFormat = {
  provider: 'freebuff',
  transcriptsFolderName: 'projects',
  folderDepthToTranscripts: 3,
  isTranscriptFile: (fileName) => fileName === CHAT_FILE_NAME,
  isAppendOnly: false,
  canDelete: false,
  readHeader,
  readMessages,
  readMessagesFrom
}
