import { describe, expect, it } from 'vitest'
import { isDigit, isLetter, isPlainLetterOrDigit } from './characters'
import { clamp } from './clamp'
import { hasPathSeparator, isSamePath } from './paths'
import { includesAny, normalizedText } from './textMatch'

describe('shared text and number helpers', () => {
  it('tells letters and digits apart', () => {
    expect([isDigit('7'), isDigit('a'), isLetter('é'), isLetter('7'), isLetter('-')]).toEqual([true, false, true, false, false])
    expect([isPlainLetterOrDigit('z'), isPlainLetterOrDigit('9'), isPlainLetterOrDigit('Z'), isPlainLetterOrDigit('é')]).toEqual([true, true, false, false])
  })

  it('matches phrases in any letter case', () => {
    expect(includesAny('Do you WANT to proceed?', ['want to'])).toBe(true)
    expect(includesAny('Done', ['want to'])).toBe(false)
    expect(normalizedText('  Codex ')).toBe('codex')
  })

  it('keeps a number between its limits', () => {
    expect([clamp(-1, 0, 5), clamp(3, 0, 5), clamp(9, 0, 5)]).toEqual([0, 3, 5])
  })

  it('compares paths by meaning', () => {
    expect(isSamePath('C:\\Work\\App\\', 'c:/work/app', true)).toBe(true)
    expect(isSamePath('/Work', '/work', false)).toBe(false)
    expect([hasPathSeparator('bin\\tool'), hasPathSeparator('tool')]).toEqual([true, false])
  })
})
