import { describe, expect, it } from 'vitest'
import { isTerminalNumber, nextTerminalNumber, terminalLabel } from './terminalNames'

describe('terminal names', () => {
  it('gives the lowest free number', () => {
    expect(nextTerminalNumber([])).toBe('1')
    expect(nextTerminalNumber(['1', 'Codex', '3'])).toBe('2')
  })

  it('adds the word Terminal only to a plain number', () => {
    expect(terminalLabel('2')).toBe('Terminal 2')
    expect(terminalLabel('review 2')).toBe('review 2')
    expect(isTerminalNumber('')).toBe(false)
  })
})
