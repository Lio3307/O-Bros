import { expect, test } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

const SESSION_ID = 'restore-test-session'
const WRAPPERS: Record<string, string> = { 'claude.cmd': '@echo %*> claude-args.txt\r\n' }

function pane(id: string, cwd: string, agentCommand: string | null): Record<string, unknown> {
  return { id, title: agentCommand ?? 'shell', cwd, account: null, startCommand: null, agentCommand, isAgentRunning: agentCommand !== null }
}

function savedSession(cwd: string): string {
  const createdAt = Date.now() - 60_000
  return JSON.stringify({
    activeTabId: 'agents',
    split: null,
    tabs: [
      {
        kind: 'terminal',
        id: 'agents',
        title: 'claude',
        isTitleFromAgent: true,
        cwd,
        createdAt,
        layout: { kind: 'split', direction: 'horizontal', first: { kind: 'pane', paneId: 'claude-pane' }, second: { kind: 'pane', paneId: 'other-pane' } },
        panes: { 'claude-pane': pane('claude-pane', cwd, 'claude'), 'other-pane': pane('other-pane', cwd, 'someagent') },
        focusedPaneId: 'claude-pane'
      }
    ]
  })
}

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true, binFiles: WRAPPERS })
})

test.afterEach(async () => {
  await app.close()
})

test('a terminal that ran an agent offers to resume its conversation after a restart', async () => {
  test.setTimeout(90_000)
  const transcriptFolder = join(app.homeFolder ?? '', '.claude', 'projects', 'restore-test')
  await mkdir(transcriptFolder, { recursive: true })
  const line = { type: 'user', cwd: app.projectFolder, message: { content: 'Fix the login bug on the settings page' } }
  await writeFile(join(transcriptFolder, `${SESSION_ID}.jsonl`), `${JSON.stringify(line)}\n`, 'utf8')

  await app.window.evaluate((session) => localStorage.setItem('o-bros.session', session), savedSession(app.projectFolder))
  await app.window.reload()

  const curtains = app.window.locator('.restore-curtain')
  await expect(curtains).toHaveCount(2, { timeout: 20_000 })
  const claudeCurtain = curtains.filter({ hasText: 'Fix the login bug' })
  await expect(claudeCurtain).toContainText('was open here')
  await expect(claudeCurtain.getByRole('button', { name: 'Resume conversation' })).toBeEnabled({ timeout: 20_000 })

  const otherCurtain = curtains.filter({ hasNotText: 'Fix the login bug' })
  await expect(otherCurtain).toContainText('keeps its own conversations')
  await expect(otherCurtain.getByRole('button', { name: 'Resume conversation' })).toHaveCount(0)
  await otherCurtain.getByRole('button', { name: 'Just the terminal' }).click()
  await expect(curtains).toHaveCount(1)

  await claudeCurtain.getByRole('button', { name: 'Resume conversation' }).click()
  await expect(curtains).toHaveCount(0)
  await expect.poll(() => readFile(join(app.projectFolder, 'claude-args.txt'), 'utf8').catch(() => ''), { timeout: 30_000 }).toContain(`--resume ${SESSION_ID}`)
})
