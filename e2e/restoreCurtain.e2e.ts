import { readProof } from './terminalHelpers'
import { expect, test } from '@playwright/test'
import { mkdir, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

const WRAPPERS: Record<string, string> = {
  'claude.cmd': '@echo %*> claude-args.txt\r\n',
  'gemini.cmd': '@echo %*> gemini-args.txt\r\n'
}

interface SavedPane {
  id: string
  agentCommand: string | null
  conversationId?: string
}

function savedSession(cwd: string, panes: SavedPane[]): string {
  const [first, second] = panes
  const layout =
    second === undefined
      ? { kind: 'pane', paneId: first.id }
      : { kind: 'split', direction: 'horizontal', first: { kind: 'pane', paneId: first.id }, second: { kind: 'pane', paneId: second.id } }
  const paneRecords = Object.fromEntries(
    panes.map((pane) => [
      pane.id,
      { id: pane.id, title: pane.agentCommand ?? 'shell', cwd, account: null, startCommand: null, agentCommand: pane.agentCommand, isAgentRunning: true, conversationId: pane.conversationId }
    ])
  )
  return JSON.stringify({
    activeTabId: 'agents',
    split: null,
    tabs: [{ kind: 'terminal', id: 'agents', title: 'agents', isTitleFromAgent: false, cwd, createdAt: Date.now() - 600_000, layout, panes: paneRecords, focusedPaneId: first.id }]
  })
}

async function writeClaudeConversation(sessionId: string, text: string, ageMs: number): Promise<void> {
  const folder = join(app.homeFolder ?? '', '.claude', 'projects', 'restore-test')
  await mkdir(folder, { recursive: true })
  const filePath = join(folder, `${sessionId}.jsonl`)
  await writeFile(filePath, `${JSON.stringify({ type: 'user', cwd: app.projectFolder, message: { content: text } })}\n`, 'utf8')
  const modified = new Date(Date.now() - ageMs)
  await utimes(filePath, modified, modified)
}

async function writeGeminiConversation(sessionId: string, text: string): Promise<void> {
  const projectFolder = join(app.homeFolder ?? '', '.gemini', 'tmp', 'restore-test')
  await mkdir(join(projectFolder, 'chats'), { recursive: true })
  await writeFile(join(projectFolder, '.project_root'), app.projectFolder.toLowerCase(), 'utf8')
  const records = [
    { sessionId, startTime: new Date().toISOString(), kind: 'main' },
    { id: 'u1', type: 'user', content: [{ text }] }
  ]
  const fileName = `session-2026-11-22T10-00-${sessionId.slice(0, 8)}.jsonl`
  await writeFile(join(projectFolder, 'chats', fileName), records.map((record) => JSON.stringify(record)).join('\n') + '\n', 'utf8')
}

async function restartWith(panes: SavedPane[], afterRestart = 'ask'): Promise<void> {
  await app.window.evaluate(
    ({ session, choice }) => {
      localStorage.setItem('o-bros.session', session)
      localStorage.setItem('o-bros.agentsAfterRestart', choice)
    },
    { session: savedSession(app.projectFolder, panes), choice: afterRestart }
  )
  await app.window.reload()
}

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true, binFiles: WRAPPERS })
})

test.afterEach(async () => {
  await app.close()
})

test('a terminal that ran an agent offers to resume its conversation after a restart', async () => {
  test.setTimeout(90_000)
  await writeClaudeConversation('found-by-folder', 'Fix the login bug on the settings page', 60_000)
  await restartWith([
    { id: 'claude-pane', agentCommand: 'claude' },
    { id: 'other-pane', agentCommand: 'someagent' }
  ])

  const curtains = app.window.locator('.restore-curtain')
  await expect(curtains).toHaveCount(2, { timeout: 20_000 })
  const claudeCurtain = curtains.filter({ hasText: 'Fix the login bug' })
  await expect(claudeCurtain).toContainText('was open here')
  await expect(claudeCurtain.getByRole('button', { name: 'Resume conversation' })).toBeEnabled({ timeout: 20_000 })

  const otherCurtain = curtains.filter({ hasNotText: 'Fix the login bug' })
  await expect(otherCurtain).toContainText('did not find')
  await expect(otherCurtain.getByRole('button', { name: 'Resume conversation' })).toHaveCount(0)
  await otherCurtain.getByRole('button', { name: 'Just the terminal' }).click()
  await expect(curtains).toHaveCount(1)

  await claudeCurtain.getByRole('button', { name: 'Resume conversation' }).click()
  await expect(curtains).toHaveCount(0)
  await expect.poll(() => readProof(app, 'claude-args.txt'), { timeout: 30_000 }).toContain('--resume found-by-folder')
})

test('the conversation saved with a terminal wins over a newer one, and Gemini CLI comes back to its exact conversation', async () => {
  test.setTimeout(90_000)
  const geminiSessionId = 'abcd1234-0000-4000-8000-000000000001'
  await writeClaudeConversation('saved-with-pane', 'The task this pane had', 300_000)
  await writeClaudeConversation('newer-elsewhere', 'Another terminal did this', 10_000)
  await writeGeminiConversation(geminiSessionId, 'Translate the error messages')
  await restartWith([
    { id: 'claude-pane', agentCommand: 'claude', conversationId: 'saved-with-pane' },
    { id: 'gemini-pane', agentCommand: 'gemini' }
  ])

  const claudeCurtain = app.window.locator('.restore-curtain', { hasText: 'The task this pane had' })
  await expect(claudeCurtain.getByRole('button', { name: 'Resume conversation' })).toBeEnabled({ timeout: 20_000 })
  const geminiCurtain = app.window.locator('.restore-curtain', { hasText: 'Translate the error messages' })
  await geminiCurtain.getByRole('button', { name: 'Resume conversation' }).click()
  await expect.poll(() => readProof(app, 'gemini-args.txt'), { timeout: 30_000 }).toContain('--resume ' + geminiSessionId)

  await claudeCurtain.getByRole('button', { name: 'Resume conversation' }).click()
  await expect.poll(() => readProof(app, 'claude-args.txt'), { timeout: 30_000 }).toContain('--resume saved-with-pane')
})

test('Resume automatically brings the conversation back without asking', async () => {
  test.setTimeout(90_000)
  await writeClaudeConversation('auto-session', 'Keep going on the parser', 60_000)
  await restartWith([{ id: 'claude-pane', agentCommand: 'claude' }], 'resume')
  await expect.poll(() => readProof(app, 'claude-args.txt'), { timeout: 30_000 }).toContain('--resume auto-session')
  await expect(app.window.locator('.restore-curtain')).toHaveCount(0)
})

test('an agent started from O-BROS gets a conversation id that O-BROS keeps with the terminal', async () => {
  test.setTimeout(90_000)
  await app.window.evaluate(() => {
    localStorage.setItem('o-bros.agentLaunchers', JSON.stringify([{ id: 'claude', name: 'Claude Code', command: 'claude' }]))
    localStorage.setItem('o-bros.shownAgents', JSON.stringify(['claude']))
  })
  await app.window.reload()
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByRole('button', { name: 'Claude' }).first().click()
  await expect.poll(() => readProof(app, 'claude-args.txt'), { timeout: 30_000 }).toContain('--session-id ')
  const chosenId = (await readProof(app, 'claude-args.txt')).split('--session-id ')[1].trim()
  await expect
    .poll(() => app.window.evaluate(() => localStorage.getItem('o-bros.session') ?? ''), { timeout: 10_000 })
    .toContain(`"conversationId":"${chosenId}"`)
})

test('Just the terminal is remembered, so the next restart does not ask again', async () => {
  test.setTimeout(90_000)
  await restartWith([{ id: 'plain-pane', agentCommand: 'someagent' }])
  const curtain = app.window.locator('.restore-curtain')
  await curtain.getByRole('button', { name: 'Just the terminal' }).click()
  await expect(curtain).toHaveCount(0)
  await expect
    .poll(() => app.window.evaluate(() => localStorage.getItem('o-bros.session') ?? ''), { timeout: 10_000 })
    .toContain('"agentCommand":null')

  await app.window.reload()
  await expect(app.window.locator('.xterm')).toHaveCount(1, { timeout: 20_000 })
  await expect(curtain).toHaveCount(0)
})
