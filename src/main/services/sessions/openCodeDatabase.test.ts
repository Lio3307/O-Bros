import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openCodeFamilyDatabase } from './openCodeDatabase'
import { likePatternOf } from './openCodeFormat'

let folder = ''

function createMessagesLayout(path: string): void {
  const database = new DatabaseSync(path)
  database.exec('create table session_v2 (id text primary key, parent_id text, directory text, title text, time_updated integer, time_archived integer)')
  database.exec('create table session_message (session_id text, type text, seq integer, data text)')
  const addSession = database.prepare('insert into session_v2 values (?, ?, ?, ?, ?, null)')
  addSession.run('ses_named', null, 'E:/Work/shop', 'Fix the cart total', 2000)
  addSession.run('ses_untitled', null, 'E:/Work/shop', null, 3000)
  addSession.run('ses_child', 'ses_named', 'E:/Work/shop', 'A subagent task', 4000)
  const addMessage = database.prepare('insert into session_message values (?, ?, ?, ?)')
  addMessage.run('ses_named', 'synthetic', 1, JSON.stringify({ text: '<system-reminder>plan mode</system-reminder>' }))
  addMessage.run('ses_named', 'user', 2, JSON.stringify({ text: 'The cart total is wrong 100%' }))
  addMessage.run('ses_named', 'assistant', 3, JSON.stringify({ content: [{ type: 'reasoning', text: 'thinking' }, { type: 'text', text: 'Fixed the rounding.' }] }))
  addMessage.run('ses_untitled', 'user', 1, JSON.stringify({ text: 'Add a dark mode' }))
  database.close()
}

function createPartsLayout(path: string): void {
  const database = new DatabaseSync(path)
  database.exec('create table session (id text primary key, directory text, title text, time_updated integer)')
  database.exec('create table message (id text primary key, session_id text, time_created integer, data text)')
  database.exec('create table part (id text primary key, message_id text, data text)')
  database.prepare('insert into session values (?, ?, ?, ?)').run('ses_kilo', 'E:/Work/blog', 'New session - 2026-09-01T10:00:00.000Z', 5000)
  const addMessage = database.prepare('insert into message values (?, ?, ?, ?)')
  addMessage.run('msg_1', 'ses_kilo', 1, JSON.stringify({ role: 'user' }))
  addMessage.run('msg_2', 'ses_kilo', 2, JSON.stringify({ role: 'assistant' }))
  const addPart = database.prepare('insert into part values (?, ?, ?)')
  addPart.run('prt_1', 'msg_1', JSON.stringify({ type: 'text', text: 'Write the release post' }))
  addPart.run('prt_2', 'msg_1', JSON.stringify({ type: 'text', synthetic: true, text: 'Called the Read tool' }))
  addPart.run('prt_3', 'msg_2', JSON.stringify({ type: 'tool', tool: 'read' }))
  addPart.run('prt_4', 'msg_2', JSON.stringify({ type: 'text', text: 'Here is a draft.' }))
  database.close()
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'opencode-family-'))
  createMessagesLayout(join(folder, 'opencode.db'))
  createPartsLayout(join(folder, 'kilo.db'))
})

afterAll(async () => {
  await rm(folder, { recursive: true, force: true })
})

describe('OpenCode 2 database (session_v2 and session_message)', () => {
  const database = openCodeFamilyDatabase(() => join(folder, 'opencode.db'))

  it('lists top-level conversations newest first, titled by the agent or by the first message', async () => {
    const sessions = await database.listSessions()
    expect(sessions.map((session) => [session.id, session.title])).toEqual([
      ['ses_untitled', 'Add a dark mode'],
      ['ses_named', 'Fix the cart total']
    ])
    expect(sessions[1].sizeBytes).toBeGreaterThan(0)
  })

  it('reads only what the user and the agent said', async () => {
    expect(await database.readMessages('ses_named')).toEqual([
      { role: 'user', text: 'The cart total is wrong 100%' },
      { role: 'assistant', text: 'Fixed the rounding.' }
    ])
  })

  it('searches with % and _ taken literally', async () => {
    expect([...(await database.readMatches(['ses_untitled', 'ses_named'], likePatternOf('100%'), 10)).keys()]).toEqual(['ses_named'])
    expect((await database.readMatches(['ses_untitled', 'ses_named'], likePatternOf('wrong_1'), 10)).size).toBe(0)
  })
})

describe('Kilo and older OpenCode database (session, message and part)', () => {
  const database = openCodeFamilyDatabase(() => join(folder, 'kilo.db'))

  it('works without parent or archive columns and replaces the placeholder title', async () => {
    const sessions = await database.listSessions()
    expect(sessions.map((session) => [session.id, session.title])).toEqual([['ses_kilo', 'Write the release post']])
    expect(sessions[0].directory).toContain('blog')
  })

  it('joins the text parts of each message and leaves out tool and synthetic parts', async () => {
    expect(await database.readMessages('ses_kilo')).toEqual([
      { role: 'user', text: 'Write the release post' },
      { role: 'assistant', text: 'Here is a draft.' }
    ])
  })

  it('finds a conversation by the text of its parts', async () => {
    expect([...(await database.readMatches(['ses_kilo'], likePatternOf('draft'), 10)).keys()]).toEqual(['ses_kilo'])
  })
})

describe('a missing or unknown database', () => {
  it('gives no conversations instead of failing', async () => {
    expect(await openCodeFamilyDatabase(() => join(folder, 'missing.db')).listSessions()).toEqual([])
  })
})
