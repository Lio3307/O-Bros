import { selectProject } from './appSetup'
import { restartWith, writeClaudeConversation, writeGeminiConversation } from './savedConversations'
import { readProof, typeInTerminal } from './terminalHelpers'
import { expect, test } from '@playwright/test'
import { launchApp, type RunningApp } from './launchApp'

const RESUME = { name: 'Resume conversation' }
const GEMINI_ID = 'abcd1234-0000-4000-8000-000000000002'

let app: RunningApp

const AGENT_SOURCE = `const { writeFileSync } = require('node:fs')
const { basename } = require('node:path')
const name = basename(__dirname).split('-')[0]
writeFileSync(name + '-args.txt', process.argv.slice(2).join(' ') + ' .')
console.log(name + ' is ready')
process.stdin.on('data', (typed) => {
  if (String(typed).trim() === 'exit') {
    writeFileSync(name + '-ended.txt', 'ended')
    process.exit()
  }
})
`

function npmWrapper(packageName: string): string {
  return `@node "%USERPROFILE%\\tools\\${packageName}\\index.js" %*\r\n`
}

const curtain = () => app.window.locator('.restore-curtain')
const savedSession = () => app.window.evaluate(() => localStorage.getItem('o-bros.session') ?? '')

async function resumeOldConversation(): Promise<void> {
  await writeClaudeConversation(app, 'old-talk', 'The old conversation', 300_000)
  await restartWith(app, [{ id: 'agent-pane', agentCommand: 'claude', conversationId: 'old-talk' }])
  await expect(curtain()).toContainText('The old conversation', { timeout: 20_000 })
  await curtain().getByRole('button', RESUME).click()
  await expect.poll(() => readProof(app, 'claude-args.txt'), { timeout: 30_000 }).toContain('--resume old-talk')
  await app.window.waitForTimeout(3500)
}

async function exitAgent(name: string): Promise<void> {
  await typeInTerminal(app, 'exit')
  await expect.poll(() => readProof(app, `${name}-ended.txt`), { timeout: 20_000 }).toContain('ended')
}

async function reopen(): Promise<void> {
  await app.closeAndReopen()
  await selectProject(app)
  await expect(app.window.locator('.xterm')).toHaveCount(1, { timeout: 20_000 })
}

test.beforeEach(async () => {
  test.setTimeout(150_000)
  app = await launchApp({
    separateHome: true,
    binFiles: { 'claude.cmd': npmWrapper('claude-code'), 'gemini.cmd': npmWrapper('gemini-cli') },
    homeFiles: { 'tools/claude-code/index.js': AGENT_SOURCE, 'tools/gemini-cli/index.js': AGENT_SOURCE }
  })
})

test.afterEach(async () => {
  await app.close()
})

test('an agent still running when O-BROS closes is offered again, also when the question was left unanswered', async () => {
  await resumeOldConversation()
  await reopen()
  await expect(curtain()).toContainText('The old conversation', { timeout: 20_000 })
  await reopen()
  await expect(curtain()).toContainText('The old conversation', { timeout: 20_000 })
})

test('an agent you exited before closing is not offered again', async () => {
  await resumeOldConversation()
  await exitAgent('claude')
  await reopen()
  await app.window.waitForTimeout(2000)
  await expect(curtain()).toHaveCount(0)
  expect(await savedSession()).toContain('agent-pane')
})

test('after a new conversation with the same agent, the newest one is offered', async () => {
  await resumeOldConversation()
  await typeInTerminal(app, 'start a new conversation')
  await writeClaudeConversation(app, 'new-talk', 'The new conversation', 0)
  await reopen()
  await expect(curtain()).toContainText('The new conversation', { timeout: 20_000 })
})

test('after switching to another agent, that agent and its conversation are offered', async () => {
  await resumeOldConversation()
  await exitAgent('claude')
  await typeInTerminal(app, 'gemini')
  await expect.poll(() => readProof(app, 'gemini-args.txt'), { timeout: 20_000 }).not.toBe('')
  await expect.poll(savedSession, { timeout: 30_000 }).toContain('"agentCommand":"gemini"')
  await writeGeminiConversation(app, GEMINI_ID, 'Talk with the other agent')
  await reopen()
  await expect(curtain()).toContainText('Talk with the other agent', { timeout: 20_000 })
  await expect(curtain()).toContainText('gemini was open here')
})

test('Start new forgets the old conversation, also for an agent that cannot be given an id', async () => {
  await writeGeminiConversation(app, GEMINI_ID, 'The old Gemini conversation')
  await restartWith(app, [{ id: 'agent-pane', agentCommand: 'gemini', conversationId: GEMINI_ID }])
  await expect(curtain()).toContainText('The old Gemini conversation', { timeout: 20_000 })
  await curtain().getByRole('button', { name: 'Start new' }).click()
  await expect.poll(() => readProof(app, 'gemini-args.txt'), { timeout: 30_000 }).not.toBe('')
  await reopen()
  await expect(curtain()).toContainText('did not find', { timeout: 20_000 })
})
