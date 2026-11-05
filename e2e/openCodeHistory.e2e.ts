import { expect, test } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

function writeOpenCodeDatabase(updatedAt: number): Promise<void> {
  const folder = join(app.homeFolder ?? '', '.local', 'share', 'opencode')
  return mkdir(folder, { recursive: true }).then(() => {
    const database = new DatabaseSync(join(folder, 'opencode.db'))
    database.exec('create table session_v2 (id text primary key, parent_id text, directory text, title text, time_updated integer, time_archived integer)')
    database.exec('create table session_message (session_id text, type text, seq integer, data text)')
    database.prepare('insert into session_v2 values (?, null, ?, ?, ?, null)').run('ses_cart', app.projectFolder.split(sep).join('/'),'Fix the cart total', updatedAt)
    const insert = database.prepare('insert into session_message values (?, ?, ?, ?)')
    insert.run('ses_cart', 'user', 1, JSON.stringify({ text: 'The cart total is wrong' }))
    insert.run('ses_cart', 'assistant', 2, JSON.stringify({ content: [{ type: 'reasoning', text: 'hidden thoughts' }, { type: 'text', text: 'Fixed the rounding in the cart.' }] }))
    database.close()
  })
}

function openCodeArgs(): Promise<string> {
  return readFile(join(app.projectFolder, 'opencode-args.txt'), 'utf8').catch(() => '')
}

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true, binFiles: { 'opencode.cmd': '@echo %*> opencode-args.txt\r\n' } })
})

test.afterEach(async () => {
  await app.close()
})

test('History lists, shows, finds and resumes an OpenCode conversation', async () => {
  test.setTimeout(90_000)
  await writeOpenCodeDatabase(Date.now() - 60_000)
  await app.window.getByTitle('History', { exact: true }).click()

  const row = app.window.locator('.session-item', { hasText: 'Fix the cart total' })
  await expect(row).toBeVisible({ timeout: 20_000 })
  await expect(row.getByTitle('Delete this session')).toHaveCount(0)
  await expect(row.getByTitle('Continue in another agent')).toHaveCount(0)
  await row.locator('.session-title').click()
  await expect(app.window.getByText('Fixed the rounding in the cart.')).toBeVisible()
  await expect(app.window.getByText('hidden thoughts')).toHaveCount(0)

  const search = app.window.getByPlaceholder('Search inside conversations, then press Enter')
  await search.fill('rounding')
  await search.press('Enter')
  await expect(app.window.locator('.session-snippet', { hasText: 'rounding' })).toBeVisible({ timeout: 20_000 })

  await app.window.locator('.session-item', { hasText: 'Fix the cart total' }).first().hover()
  await app.window.locator('.session-item', { hasText: 'Fix the cart total' }).first().getByTitle('Resume this session in a terminal').click()
  await expect.poll(openCodeArgs, { timeout: 30_000 }).toContain('--session ses_cart')
})

test('a terminal that ran OpenCode comes back to its exact conversation after a restart', async () => {
  test.setTimeout(90_000)
  await writeOpenCodeDatabase(Date.now() - 60_000)
  const session = JSON.stringify({
    activeTabId: 'agents',
    split: null,
    tabs: [
      {
        kind: 'terminal', id: 'agents', title: 'agents', isTitleFromAgent: false, cwd: app.projectFolder, createdAt: Date.now() - 600_000,
        layout: { kind: 'pane', paneId: 'opencode-pane' },
        panes: { 'opencode-pane': { id: 'opencode-pane', title: 'opencode', cwd: app.projectFolder, account: null, startCommand: null, agentCommand: 'opencode', isAgentRunning: true } },
        focusedPaneId: 'opencode-pane'
      }
    ]
  })
  await app.window.evaluate((saved) => localStorage.setItem('o-bros.session', saved), session)
  await app.window.reload()

  const curtain = app.window.locator('.restore-curtain', { hasText: 'Fix the cart total' })
  await curtain.getByRole('button', { name: 'Resume conversation' }).click({ timeout: 20_000 })
  await expect.poll(openCodeArgs, { timeout: 30_000 }).toContain('--session ses_cart')
})
