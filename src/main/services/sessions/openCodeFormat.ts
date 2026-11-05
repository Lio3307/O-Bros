import { isRecord } from '../../../shared/isRecord'
import type { SessionMessage } from '../../../shared/types'
import { MAX_TITLE_LENGTH } from './transcriptFormat'
import { extractText, isReadableUserText, type ContentBlock } from './transcriptText'

const TEXT_BLOCK_TYPES = ['text']
const IGNORED_USER_PREFIXES = ['<']
const PLACEHOLDER_TITLE_START = 'New session - '
const UNTITLED = 'Untitled session'

function parsedRecord(data: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(data)
    return isRecord(value) ? value : null
  } catch {
    return null
  }
}

function textOf(role: SessionMessage['role'], value: Record<string, unknown>): string {
  if (role === 'user') {
    return typeof value.text === 'string' ? value.text : ''
  }
  return Array.isArray(value.content) ? extractText(value.content as ContentBlock[], TEXT_BLOCK_TYPES) : ''
}

export function openCodeMessageOf(type: string, data: string): SessionMessage | null {
  if (type !== 'user' && type !== 'assistant') {
    return null
  }
  const value = parsedRecord(data)
  const text = value === null ? '' : textOf(type, value).trim()
  if (type === 'user' && !isReadableUserText(text, IGNORED_USER_PREFIXES)) {
    return null
  }
  return text.length > 0 ? { role: type, text } : null
}

export function openCodeTitleOf(savedTitle: string | null, firstUserData: string | null): string {
  if (savedTitle !== null && savedTitle.trim() !== '' && !savedTitle.startsWith(PLACEHOLDER_TITLE_START)) {
    return savedTitle.trim().slice(0, MAX_TITLE_LENGTH)
  }
  const firstMessage = firstUserData === null ? null : openCodeMessageOf('user', firstUserData)
  return firstMessage === null ? UNTITLED : firstMessage.text.slice(0, MAX_TITLE_LENGTH)
}

export const LIKE_ESCAPE = '!'

const LIKE_SPECIAL_CHARACTERS = ['%', '_', LIKE_ESCAPE]

export function likePatternOf(query: string): string {
  let escaped = ''
  for (const character of query) {
    escaped += LIKE_SPECIAL_CHARACTERS.includes(character) ? LIKE_ESCAPE + character : character
  }
  return `%${escaped}%`
}
