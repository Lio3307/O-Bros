import { describe, expect, it } from 'vitest'
import { accountNameToShow, configDirOf, withAccount } from './accounts'
import type { AccountRef, DetectedAccount } from './types'

const work: AccountRef = { provider: 'claude', configDir: 'C:/me/.claude-work' }
const codex: AccountRef = { provider: 'codex', configDir: 'C:/me/.codex-two' }
const detected: DetectedAccount[] = [
  { id: 'C:/me/.claude', provider: 'claude', configDir: 'C:/me/.claude', label: 'me@home', isSystemDefault: true },
  { ...work, id: work.configDir, label: 'work', isSystemDefault: false },
  { id: 'C:/me/.codex', provider: 'codex', configDir: 'C:/me/.codex', label: 'System default', isSystemDefault: true }
]

describe('accounts of a terminal', () => {
  it('replaces only the account of one provider', () => {
    expect(withAccount([work, codex], 'claude', null)).toEqual([codex])
    expect(withAccount([codex], 'claude', work)).toEqual([codex, work])
    expect(configDirOf([work, codex], 'codex')).toBe(codex.configDir)
    expect(configDirOf([work], 'gemini')).toBeNull()
  })

  it('names the account only when the provider has several', () => {
    expect(accountNameToShow(detected, 'claude', work.configDir)).toBe('work')
    expect(accountNameToShow(detected, 'claude', null)).toBe('me@home')
    expect(accountNameToShow(detected, 'codex', null)).toBeNull()
  })
})
