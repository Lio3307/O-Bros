import { isPlainLetterOrDigit } from './characters'

export interface ThemePalette {
  id: string
  label: string
  background: string
  foreground: string
  cursor: string
  selection: string
  ansi: string[]
}

export const ANSI_COLOR_COUNT = 16

export function themeIdOf(label: string): string {
  return [...label.normalize('NFD').toLowerCase()]
    .map((character) => (isPlainLetterOrDigit(character) ? character : '-'))
    .join('')
    .split('-')
    .filter((part) => part !== '')
    .join('-')
}
