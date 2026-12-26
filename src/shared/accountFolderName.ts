import { isPlainLetterOrDigit } from './characters'

const MAX_SUFFIX_LENGTH = 32
const SEPARATOR = '-'

export function accountFolderSuffix(accountName: string): string {
  const parts: string[] = []
  let currentWord = ''

  for (const character of accountName.trim().toLowerCase()) {
    if (isPlainLetterOrDigit(character)) {
      currentWord += character
    } else if (currentWord !== '') {
      parts.push(currentWord)
      currentWord = ''
    }
  }
  if (currentWord !== '') {
    parts.push(currentWord)
  }

  return parts.join(SEPARATOR).slice(0, MAX_SUFFIX_LENGTH)
}
