import { describe, expect, it } from 'vitest'
import type { LiveAgent } from '../../../../shared/activity'
import { CHECKING_MS, shownStateOf } from './shownAgentState'

const agent: LiveAgent = { paneId: 'pane', agentCommand: 'claude', cwd: null, startedAt: 0, state: 'working', isTeamMember: false, alsoRunning: [] }

describe('shownStateOf', () => {
  it('shows what the tab icon shows, not the raw output guess', () => {
    expect(shownStateOf(agent, 'done', 60_000)).toBe('idle')
    expect(shownStateOf(agent, 'asking', 60_000)).toBe('waiting')
    expect(shownStateOf(agent, 'working', 60_000)).toBe('working')
  })

  it('is still checking right after the agent appears, then falls back to the guess', () => {
    expect(shownStateOf(agent, undefined, CHECKING_MS - 1)).toBeNull()
    expect(shownStateOf(agent, undefined, CHECKING_MS)).toBe('working')
  })

  it('keeps the team member state, which comes from its run', () => {
    expect(shownStateOf({ ...agent, isTeamMember: true }, 'done', 60_000)).toBe('working')
  })
})
