import { expect, test } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

function home(...parts: string[]): string {
  return join(app.homeFolder ?? '', ...parts)
}

function forwardSlashes(path: string): string {
  return path.split(sep).join('/')
}

async function writePiSession(): Promise<void> {
  const folder = home('.pi', 'agent', 'sessions', '--sample-project--')
  await mkdir(folder, { recursive: true })
  const lines = [
    { type: 'session', version: 3, id: 'pi-uuid-1', timestamp: new Date().toISOString(), cwd: app.projectFolder },
    { type: 'message', id: 'a', message: { role: 'user', content: 'Speed up the image loader' } },
    { type: 'message', id: 'b', message: { role: 'assistant', content: [{ type: 'text', text: 'Added lazy loading.' }] } }
  ]
  await writeFile(join(folder, '2026-11-05T10-00-00-000Z_pi-uuid-1.jsonl'), lines.map((line) => JSON.stringify(line)).join('\n'), 'utf8')
}

async function writeKiloDatabase(): Promise<void> {
  const folder = home('.local', 'share', 'kilo')
  await mkdir(folder, { recursive: true })
  const database = new DatabaseSync(join(folder, 'kilo.db'))
  database.exec('create table session (id text primary key, directory text, title text, time_updated integer)')
  database.exec('create table message (id text primary key, session_id text, time_created integer, data text)')
  database.exec('create table part (id text primary key, message_id text, data text)')
  database.prepare('insert into session values (?, ?, ?, ?)').run('ses_kilo', forwardSlashes(app.projectFolder), 'Write the release post', Date.now() - 120_000)
  database.prepare('insert into message values (?, ?, ?, ?)').run('msg_1', 'ses_kilo', 1, JSON.stringify({ role: 'user' }))
  database.prepare('insert into part values (?, ?, ?)').run('prt_1', 'msg_1', JSON.stringify({ type: 'text', text: 'Write the release post' }))
  database.close()
}

async function writeFreebuffChat(): Promise<void> {
  const folder = home('.config', 'manicode', 'projects', 'sample-project', 'chats', '2026-11-05T09-00-00.000Z')
  await mkdir(folder, { recursive: true })
  const messages = [
    { id: '1', variant: 'user', content: 'Add a search box', timestamp: new Date().toISOString() },
    { id: '2', variant: 'ai', content: 'Added it to the header.', timestamp: new Date().toISOString() }
  ]
  await writeFile(join(folder, 'chat-messages.json'), JSON.stringify(messages), 'utf8')
}

function piArgs(): Promise<string> {
  return readFile(join(app.projectFolder, 'pi-args.txt'), 'utf8').catch(() => '')
}

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true, binFiles: { 'pi.cmd': '@echo %*> pi-args.txt\r\n' } })
})

test.afterEach(async () => {
  await app.close()
})

test('History shows Pi, Kilo and Freebuff conversations, with only the actions each agent supports', async () => {
  test.setTimeout(90_000)
  await Promise.all([writePiSession(), writeKiloDatabase(), writeFreebuffChat()])
  await app.window.getByTitle('History', { exact: true }).click()

  const pi = app.window.locator('.session-item', { hasText: 'Speed up the image loader' })
  const kilo = app.window.locator('.session-item', { hasText: 'Write the release post' })
  const freebuff = app.window.locator('.session-item', { hasText: 'Add a search box' })
  await expect(pi).toBeVisible({ timeout: 20_000 })
  await expect(kilo).toBeVisible()
  await expect(freebuff).toBeVisible()

  await expect(pi.getByTitle('Delete this session')).toHaveCount(1)
  await expect(pi.getByTitle(/^Resume this session/)).toHaveCount(1)
  await expect(kilo.getByTitle('Delete this session')).toHaveCount(0)
  await expect(kilo.getByTitle(/^Resume this session/)).toHaveCount(1)
  await expect(freebuff.getByTitle('Delete this session')).toHaveCount(0)
  await expect(freebuff.getByTitle(/^Resume this session/)).toHaveCount(0)

  await freebuff.locator('.session-title').click()
  await expect(app.window.getByText('Added it to the header.')).toBeVisible()

  await pi.hover()
  await pi.getByTitle(/^Resume this session/).click()
  await expect.poll(piArgs, { timeout: 30_000 }).toContain('--session pi-uuid-1')
})
