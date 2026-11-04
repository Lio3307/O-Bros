import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { commandWith, parseAgentSessionRules, sessionRuleFor } from '../../../shared/agentSessions'

const SHIPPED = parseAgentSessionRules(JSON.parse(readFileSync(join(__dirname, '..', '..', '..', '..', 'resources', 'agents', 'agent-sessions.json'), 'utf8')))

describe('agent session rules', () => {
  it('reads the shipped file', () => {
    const claude = sessionRuleFor('claude', SHIPPED)
    expect(claude?.startWithId).toEqual(['--session-id', '{id}'])
    expect(claude?.transcripts).toBe('claude')
    expect(sessionRuleFor('codex', SHIPPED)?.resume).toEqual(['resume', '{id}'])
  })

  it('finds a rule by the program, whatever the arguments, path or ending', () => {
    expect(sessionRuleFor('claude --model opus', SHIPPED)?.program).toBe('claude')
    expect(sessionRuleFor('C:/tools/Codex.cmd', SHIPPED)?.program).toBe('codex')
    expect(sessionRuleFor('someagent', SHIPPED)).toBeNull()
  })

  it('keeps the agent options and fills in the id', () => {
    expect(commandWith('claude --model opus', ['--resume', '{id}'], 'abc-123')).toBe('claude --model opus --resume abc-123')
    expect(commandWith('codex', ['resume', '--last'])).toBe('codex resume --last')
  })

  it('ignores fields that are missing or the wrong shape', () => {
    const rules = parseAgentSessionRules({ agents: { tool: { resume: [], continueLast: ['--continue'], transcripts: 'other' }, broken: 3 } })
    expect(rules).toEqual([{ program: 'tool', startWithId: null, resume: null, continueLast: ['--continue'], transcripts: null }])
    expect(parseAgentSessionRules(null)).toEqual([])
  })
})
