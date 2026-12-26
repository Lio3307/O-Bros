import type { SessionMessage } from '../../../shared/types'

export interface ContentBlock {
  type?: string
  text?: string
}

export function extractText(content: string | ContentBlock[] | undefined, textBlockTypes: string[]): string {
  if (content === undefined) {
    return ''
  }
  if (typeof content === 'string') {
    return content
  }
  return content
    .filter((block) => block.type !== undefined && textBlockTypes.includes(block.type))
    .map((block) => block.text ?? '')
    .join('\n')
}

export function isReadableUserText(text: string, ignoredPrefixes: string[]): boolean {
  return text.length > 0 && !ignoredPrefixes.some((prefix) => text.startsWith(prefix))
}

export function conversationMessage(role: string | undefined, content: string | ContentBlock[] | undefined, textTypes: string[], ignoredPrefixes: string[]): SessionMessage | null {
  if (role !== 'user' && role !== 'assistant') {
    return null
  }
  const text = extractText(content, textTypes).trim()
  if (role === 'user' && !isReadableUserText(text, ignoredPrefixes)) {
    return null
  }
  return text.length > 0 ? { role, text } : null
}
