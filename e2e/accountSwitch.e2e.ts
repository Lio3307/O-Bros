import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'
import { readProof, typeLine } from './terminalHelpers'

let app: RunningApp

const isWindows = process.platform === 'win32'
const FAKE_CLAUDE: Record<string, string> = isWindows
  ? { 'claude.cmd': '@echo account=%CLAUDE_CONFIG_DIR% args=%*>> claude-runs.txt\r\n' }
  : { claude: '#!/bin/sh\necho "account=$CLAUDE_CONFIG_DIR args=$*" >> claude-runs.txt\n' }

async function writeConversation(accountFolder: string, sessionId: string, text: string): Promise<void> {
  const folder = join(app.homeFolder ?? '', accountFolder, 'projects', 'p')
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, `${sessionId}.jsonl`), `${JSON.stringify({ type: 'user', cwd: app.projectFolder, message: { content: text } })}\n`, 'utf8')
}

async function openAccounts(): Promise<void> {
  await app.window.getByTitle('Settings', { exact: true }).click()
  await app.window.getByRole('button', { name: 'Provider accounts' }).click()
}

function card(name: string) {
  return app.window.locator('.account-card', { hasText: name })
}

async function openPlainTerminal(): Promise<void> {
  await app.window.getByTitle('Projects', { exact: true }).click()
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.waitForTimeout(3000)
}

async function lineOfRun(argument: string): Promise<string> {
  await expect.poll(() => readProof(app, 'claude-runs.txt'), { timeout: 30_000 }).toContain(argument)
  return (await readProof(app, 'claude-runs.txt')).split('\n').find((line) => line.includes(argument)) ?? ''
}

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true, binFiles: FAKE_CLAUDE })
  await writeConversation('.claude', 'home-talk', 'Talk of the default account')
  await writeConversation('.claude-work', 'work-talk', 'Talk of the work account')
  await app.window.evaluate(() => localStorage.setItem('o-bros.agentsAfterRestart', 'plain'))
  await app.window.reload()
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
})

test.afterEach(async () => {
  await app.close()
})

test('the chosen account is used in plain terminals and kept after a restart, and open terminals keep theirs', async () => {
  test.setTimeout(120_000)
  await openAccounts()
  await card('.claude-work').getByRole('button', { name: 'Use' }).click()
  await expect(app.window.getByText('New terminals now use work.')).toBeVisible()
  await openPlainTerminal()
  await typeLine(app, 'claude first')
  expect(await lineOfRun('first')).toContain('.claude-work')

  await app.window.waitForTimeout(1500)
  await app.window.reload()
  await openAccounts()
  await expect(card('.claude-work')).toContainText('Active')
  await card('System default').getByRole('button', { name: 'Use' }).click()

  await openPlainTerminal()
  await typeLine(app, 'claude second')
  expect(await lineOfRun('second')).not.toContain('.claude-work')

  await app.window.locator('.tab').first().click()
  await app.window.waitForTimeout(1000)
  await typeLine(app, 'claude third')
  expect(await lineOfRun('third')).toContain('.claude-work')
})

test('History names the account of each conversation, and Resume uses it whatever account is active', async () => {
  test.setTimeout(90_000)
  await app.window.getByTitle('History', { exact: true }).click()
  const workRow = app.window.locator('.session-item', { hasText: 'Talk of the work account' })
  await expect(workRow.locator('.session-meta')).toContainText('work ·')
  await expect(app.window.locator('.session-item', { hasText: 'Talk of the default account' }).locator('.session-meta')).toContainText('System default ·')
  await workRow.hover()
  await workRow.getByTitle('Resume this session').click()
  expect(await lineOfRun('work-talk')).toContain('.claude-work')
  await expect(app.window.locator('.tab').first()).toHaveAttribute('title', /Account: work/)
})
