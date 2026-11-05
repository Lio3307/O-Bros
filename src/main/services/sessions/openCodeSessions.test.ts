import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { likePatternOf } from './openCodeFormat'
import { listOpenCodeSessions, openCodeIdOf, openCodeKeyOf, readOpenCodeMatches, readOpenCodeMessages } from './openCodeSessions'

let dataHome = ''
const previousDataHome = process.env.XDG_DATA_HOME

function addSession(database: DatabaseSync, id: string, title: string | null, updatedAt: number, parentId: string | null = null): void {
  database
    .prepare('insert into session_v2 (id, parent_id, directory, title, time_updated, time_archived) values (?, ?, ?, ?, ?, null)')
    .run(id, parentId, 'E:/Work/shop', title, updatedAt)
}

function addMessage(database: DatabaseSync, sessionId: string, seq: number, type: string, data: unknown): void {
  database.prepare('insert into session_message (session_id, type, seq, data) values (?, ?, ?, ?)').run(sessionId, type, seq, JSON.stringify(data))
}

beforeAll(async () => {
  dataHome = await mkdtemp(join(tmpdir(), 'opencode-test-'))
  await mkdir(join(dataHome, 'opencode'))
  const database = new DatabaseSync(join(dataHome, 'opencode', 'opencode.db'))
  database.exec('create table session_v2 (id text primary key, parent_id text, directory text, title text, time_updated integer, time_archived integer)')
  database.exec('create table session_message (session_id text, type text, seq integer, data text)')
  addSession(database, 'ses_named', 'Fix the cart total', 2000)
  addSession(database, 'ses_untitled', null, 3000)
  addSession(database, 'ses_child', 'A subagent task', 4000, 'ses_named')
  addMessage(database, 'ses_named', 1, 'synthetic', { text: '<system-reminder>plan mode</system-reminder>' })
  addMessage(database, 'ses_named', 2, 'user', { text: 'The cart total is wrong 100%' })
  addMessage(database, 'ses_named', 3, 'assistant', { content: [{ type: 'reasoning', text: 'thinking' }, { type: 'text', text: 'Fixed the rounding.' }] })
  addMessage(database, 'ses_untitled', 1, 'user', { text: 'Add a dark mode' })
  database.close()
  process.env.XDG_DATA_HOME = dataHome
})

afterAll(async () => {
  process.env.XDG_DATA_HOME = previousDataHome
  await rm(dataHome, { recursive: true, force: true })
})

describe('OpenCode sessions', () => {
  it('lists top-level conversations newest first, titled by OpenCode or by the first message', async () => {
    const sessions = await listOpenCodeSessions()
    expect(sessions.map((session) => [session.id, session.title])).toEqual([
      ['ses_untitled', 'Add a dark mode'],
      ['ses_named', 'Fix the cart total']
    ])
    expect(sessions[0].directory).toContain('shop')
    expect(sessions[1].sizeBytes).toBeGreaterThan(0)
  })

  it('reads only what the user and the agent said', async () => {
    expect(await readOpenCodeMessages('ses_named')).toEqual([
      { role: 'user', text: 'The cart total is wrong 100%' },
      { role: 'assistant', text: 'Fixed the rounding.' }
    ])
  })

  it('searches with % taken literally', async () => {
    const found = await readOpenCodeMatches(['ses_untitled', 'ses_named'], likePatternOf('100%'), 10)
    expect([...found.keys()]).toEqual(['ses_named'])
    expect((await readOpenCodeMatches(['ses_untitled', 'ses_named'], likePatternOf('wrong_1'), 10)).size).toBe(0)
  })

  it('turns a session id into a History key and back', () => {
    expect(openCodeIdOf(openCodeKeyOf('ses_named'))).toBe('ses_named')
    expect(openCodeIdOf('C:/Users/me/.claude/projects/a.jsonl')).toBeNull()
  })
})
