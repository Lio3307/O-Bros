import { describe, expect, it } from 'vitest'
import { historyAgentOf } from './historyAgents'

describe('historyAgentOf', () => {
  it('accepts only agents History can read', () => {
    expect(historyAgentOf('pi')).toBe('pi')
    expect(historyAgentOf('someagent')).toBeNull()
    expect(historyAgentOf(42)).toBeNull()
  })
})
