import { readFile, realpath } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { isRecord } from '../../../shared/isRecord'
import type { SessionMessage } from '../../../shared/types'
import { MAX_TITLE_LENGTH, TRANSCRIPT_EXTENSION, type TranscriptFormat, type TranscriptHeader } from './transcriptFormat'
import type { ReadMessages } from './transcriptLines'

const SESSION_FILE_PREFIX = 'session-'
const OLD_FILE_EXTENSION = '.json'
const PROJECT_ROOT_FILE = '.project_root'
const ID_LENGTH_IN_FILE_NAME = 8
const ROLE_OF_TYPE: Record<string, SessionMessage['role']> = { user: 'user', gemini: 'assistant' }

interface GeminiChat {
  sessionId: string | null
  messages: SessionMessage[]
  sizeBytes: number
}

export function isGeminiChatFile(fileName: string): boolean {
  return fileName.startsWith(SESSION_FILE_PREFIX) && (fileName.endsWith(TRANSCRIPT_EXTENSION) || fileName.endsWith(OLD_FILE_EXTENSION))
}

function partsTextOf(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (!Array.isArray(value)) {
    return ''
  }
  return value
    .map((part) => (isRecord(part) && typeof part.text === 'string' ? part.text : ''))
    .filter((text) => text !== '')
    .join('\n')
}

function messageOf(record: Record<string, unknown>): SessionMessage | null {
  const role = typeof record.type === 'string' ? ROLE_OF_TYPE[record.type] : undefined
  if (role === undefined) {
    return null
  }
  const shown = role === 'user' ? partsTextOf(record.displayContent).trim() : ''
  const text = shown === '' ? partsTextOf(record.content).trim() : shown
  return text === '' ? null : { role, text }
}

function recordsOf(text: string, isOldFormat: boolean): Record<string, unknown>[] {
  if (isOldFormat) {
    const chat: unknown = JSON.parse(text)
    if (!isRecord(chat)) {
      return []
    }
    const messages = Array.isArray(chat.messages) ? chat.messages.filter(isRecord) : []
    return [chat, ...messages]
  }
  return text.split('\n').flatMap((line) => {
    try {
      const record: unknown = JSON.parse(line)
      return isRecord(record) ? [record] : []
    } catch {
      return []
    }
  })
}

export function parseGeminiChat(text: string, isOldFormat: boolean): Omit<GeminiChat, 'sizeBytes'> {
  let sessionId: string | null = null
  const messagesById = new Map<string, SessionMessage>()
  let unnamedCount = 0
  for (const record of recordsOf(text, isOldFormat)) {
    if (sessionId === null && typeof record.sessionId === 'string') {
      sessionId = record.sessionId
    }
    const message = messageOf(record)
    if (message === null) {
      continue
    }
    unnamedCount += 1
    messagesById.set(typeof record.id === 'string' ? record.id : `unnamed-${unnamedCount}`, message)
  }
  return { sessionId, messages: [...messagesById.values()] }
}

async function readChat(filePath: string): Promise<GeminiChat> {
  const text = await readFile(filePath, 'utf8')
  return { ...parseGeminiChat(text, filePath.endsWith(OLD_FILE_EXTENSION)), sizeBytes: Buffer.byteLength(text) }
}

async function projectPathOf(filePath: string): Promise<string | null> {
  const markerPath = join(dirname(dirname(filePath)), PROJECT_ROOT_FILE)
  const recorded = (await readFile(markerPath, 'utf8').catch(() => '')).trim()
  if (recorded === '') {
    return null
  }
  return realpath(recorded).catch(() => recorded)
}

function fileMightHold(filePath: string, sessionId: string): boolean {
  return basename(filePath).includes(sessionId.slice(0, ID_LENGTH_IN_FILE_NAME))
}

function sessionIdFromFileName(filePath: string): string {
  const name = basename(filePath)
  return name.slice(0, name.lastIndexOf('.'))
}

async function readHeader(filePath: string): Promise<TranscriptHeader> {
  const [chat, projectPath] = await Promise.all([readChat(filePath).catch(() => null), projectPathOf(filePath)])
  const firstUser = chat?.messages.find((message) => message.role === 'user')
  return {
    sessionId: chat?.sessionId ?? sessionIdFromFileName(filePath),
    title: firstUser === undefined ? 'Untitled session' : firstUser.text.slice(0, MAX_TITLE_LENGTH),
    projectPath
  }
}

async function readMessages(filePath: string): Promise<SessionMessage[]> {
  return (await readChat(filePath)).messages
}

async function readMessagesFrom(filePath: string): Promise<ReadMessages> {
  const { messages, sizeBytes } = await readChat(filePath)
  return { messages, endByte: sizeBytes }
}

export const geminiFormat: TranscriptFormat = {
  provider: 'gemini',
  transcriptsFolderName: 'tmp',
  folderDepthToTranscripts: 2,
  isTranscriptFile: isGeminiChatFile,
  isAppendOnly: false,
  fileMightHold,
  canDelete: true,
  readHeader,
  readMessages,
  readMessagesFrom
}
