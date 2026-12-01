import { readProof, savedOutput, typeInTerminal } from './terminalHelpers'
import { expect, test } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { countActivity, expectActivity } from './activityEntries'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

const isWindows = process.platform === 'win32'
const SHELL_AGENT_COMMAND = isWindows ? 'powershell -NoLogo' : 'bash'
const SHELL_AGENT_START_MS = 5000
const GIT_BASH = 'C:\\Program Files\\Git\\usr\\bin\\bash.exe'
const IDENTITY = '-c user.email=e2e@example.com -c user.name=e2e'

test.beforeEach(async () => {
  app = await launchApp()
  await app.window.evaluate(
    ({ launchers, shown, identity }) => {
      localStorage.setItem('o-bros.agentLaunchers', launchers)
      localStorage.setItem('o-bros.shownAgents', shown)
      localStorage.setItem('o-bros.agentCommitIdentity', identity)
      localStorage.setItem('o-bros.agentGitPolicy', 'ask')
    },
    {
      launchers: JSON.stringify([{ id: 'shell-agent', name: 'ShellAgent', command: SHELL_AGENT_COMMAND }]),
      shown: JSON.stringify(['shell-agent']),
      identity: JSON.stringify({ name: 'Project Owner', email: 'owner@example.com' })
    }
  )
  await app.window.reload()
  await app.window.waitForSelector('.rail')
})

test.afterEach(async () => {
  await app.close()
})

test('asks the user before an agent commits, and blocks it when refused', async () => {
  test.setTimeout(120_000)
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByRole('button', { name: 'ShellAgent' }).click()
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
  await app.window.waitForTimeout(SHELL_AGENT_START_MS)

  await typeInTerminal(app, savedOutput('git init -q', 'init-proof.txt'))
  await expect.poll(() => readProof(app, 'init-proof.txt').then(() => true), { timeout: 30_000 }).toBe(true)

  await typeInTerminal(app, savedOutput(`git ${IDENTITY} commit --allow-empty -m first-commit -m "Co-Authored-By: Claude <noreply@anthropic.com>"`, 'first-proof.txt'))
  await expect(app.window.getByText('Allow it to commit?')).toBeVisible({ timeout: 30_000 })
  await app.window.getByRole('button', { name: 'Allow' }).click()
  await expect.poll(() => readProof(app, 'first-proof.txt'), { timeout: 30_000 }).toContain('first-commit')

  await typeInTerminal(app, savedOutput(`git ${IDENTITY} commit --allow-empty -m second-commit`, 'second-proof.txt'))
  await expect(app.window.getByText('Allow it to commit?')).toBeVisible({ timeout: 30_000 })
  await app.window.getByRole('button', { name: 'Cancel' }).click()
  await expect.poll(() => readProof(app, 'second-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')

  await typeInTerminal(app, savedOutput('git log --format=fuller', 'log-proof.txt'))
  await expect.poll(() => readProof(app, 'log-proof.txt'), { timeout: 30_000 }).toContain('first-commit')
  const log = await readProof(app, 'log-proof.txt')
  expect(log).not.toContain('second-commit')
  expect(log).toContain('Author:     Project Owner <owner@example.com>')
  expect(log).toContain('Commit:     Project Owner <owner@example.com>')
  expect(log).not.toContain('Co-Authored-By')

  await expectActivity(app, ['started'])
  await expectActivity(app, ['tried to commit', 'allowed'])
  await expectActivity(app, ['second-commit', 'denied'])
})

test('asks for the commit name and email the first time an agent commits', async () => {
  test.setTimeout(120_000)
  await app.window.evaluate(() => localStorage.removeItem('o-bros.agentCommitIdentity'))
  await app.window.reload()
  await app.window.waitForSelector('.rail')
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByRole('button', { name: 'ShellAgent' }).click()
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
  await app.window.waitForTimeout(SHELL_AGENT_START_MS)

  await typeInTerminal(app, savedOutput('git init -q', 'init-proof.txt'))
  await expect.poll(() => readProof(app, 'init-proof.txt').then(() => true), { timeout: 30_000 }).toBe(true)
  await typeInTerminal(app, savedOutput('git commit --allow-empty -m asked-identity', 'commit-proof.txt'))

  await app.window.getByRole('button', { name: 'Allow' }).click()
  await app.window.getByPlaceholder('Your name').fill('First Time')
  await app.window.getByRole('button', { name: 'Next' }).click()
  await app.window.getByPlaceholder('you@example.com').fill('first@example.com')
  await app.window.getByRole('button', { name: 'Save' }).click()

  await expect.poll(() => readProof(app, 'commit-proof.txt'), { timeout: 30_000 }).toContain('asked-identity')
  await typeInTerminal(app, savedOutput('git log --format=fuller', 'log-proof.txt'))
  await expect.poll(() => readProof(app, 'log-proof.txt'), { timeout: 30_000 }).toContain('Author:     First Time <first@example.com>')
})

test('refuses agent commits, branches and worktrees by default without asking', async () => {
  test.setTimeout(120_000)
  await app.window.evaluate(() => localStorage.removeItem('o-bros.agentGitPolicy'))
  await app.window.reload()
  await app.window.waitForSelector('.rail')
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByRole('button', { name: 'ShellAgent' }).click()
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
  await app.window.waitForTimeout(SHELL_AGENT_START_MS)

  await typeInTerminal(app, savedOutput(`git init -q; git ${IDENTITY} commit --allow-empty -m base`, 'init-proof.txt'))
  await expect.poll(() => readProof(app, 'init-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')

  await typeInTerminal(app, savedOutput(`git ${IDENTITY} commit --allow-empty -m by-agent`, 'commit-proof.txt'))
  await expect.poll(() => readProof(app, 'commit-proof.txt').then((text) => text.split(/\s+/).join(' ')), { timeout: 30_000 }).toContain('does not let agents commit')
  await typeInTerminal(app, savedOutput(`git ${IDENTITY} -c alias.zz=commit zz --allow-empty -m through-alias`, 'alias-proof.txt'))
  await expect.poll(() => readProof(app, 'alias-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  await typeInTerminal(app, savedOutput('git config alias.yy commit; git yy --allow-empty -m through-saved-alias', 'saved-alias-proof.txt'))
  await expect.poll(() => readProof(app, 'saved-alias-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  await typeInTerminal(app, savedOutput(`git config alias.xx '!git commit --allow-empty -m through-shell-alias'; git xx`, 'shell-alias-proof.txt'))
  await expect.poll(() => readProof(app, 'shell-alias-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  await typeInTerminal(app, savedOutput(`git config alias.lg 'log --format="%h keep this together" -1'; git lg`, 'read-alias-proof.txt'))
  await expect.poll(() => readProof(app, 'read-alias-proof.txt'), { timeout: 30_000 }).not.toBe('')
  expect(await readProof(app, 'read-alias-proof.txt')).not.toContain('GIT_BLOCKED')
  await typeInTerminal(app, savedOutput('git update-ref refs/heads/plumbing HEAD', 'plumbing-proof.txt'))
  await expect.poll(() => readProof(app, 'plumbing-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  await typeInTerminal(app, savedOutput('git checkout -b agent-branch', 'branch-proof.txt'))
  await expect.poll(() => readProof(app, 'branch-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  await typeInTerminal(app, savedOutput('git worktree add ../agent-tree', 'tree-proof.txt'))
  await expect.poll(() => readProof(app, 'tree-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  if (isWindows) {
    await typeInTerminal(app, savedOutput('git commit --allow-empty -m "first`nsecond"', 'cut-proof.txt'))
    await expect.poll(() => readProof(app, 'cut-proof.txt'), { timeout: 30_000 }).toContain('Windows cut this git command')
    await typeInTerminal(app, savedOutput(`git ${IDENTITY} commit --allow-empty -m 'odd"quote'`, 'quote-proof.txt'))
    await expect.poll(() => readProof(app, 'quote-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
  }
  await expect(app.window.getByText('Allow it to commit?')).toHaveCount(0)

  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.waitForTimeout(SHELL_AGENT_START_MS)
  const plainTerminal = app.window.locator('.workspace .xterm-helper-textarea').last()
  await plainTerminal.focus()
  await app.window.keyboard.type(savedOutput(`git ${IDENTITY} commit --allow-empty -m by-me`, 'mine-proof.txt'))
  await app.window.keyboard.press('Enter')
  await expect.poll(() => readProof(app, 'mine-proof.txt'), { timeout: 30_000 }).toContain('by-me')
  expect(await readProof(app, 'mine-proof.txt')).not.toContain('GIT_BLOCKED')

  await expect.poll(() => countActivity(app, ['tried to commit', 'denied']), { timeout: 15_000 }).toBeGreaterThan(0)
})

test('stops an agent in Git Bash when more commands follow, and its other ways to commit, but not the user', async () => {
  test.skip(!isWindows || !existsSync(GIT_BASH), 'needs Git Bash on Windows')
  test.setTimeout(120_000)
  await app.window.evaluate(() => localStorage.removeItem('o-bros.agentGitPolicy'))
  await app.window.reload()
  await app.window.waitForSelector('.rail')
  const runInGitBash = `const result = require('child_process').spawnSync(${JSON.stringify(GIT_BASH)}, ['-c', process.argv[2]], { encoding: 'utf8' }); console.log(result.stdout + result.stderr)`
  for (const folder of ['claude-code', 'plain-tool']) {
    await mkdir(join(app.projectFolder, 'tools', folder), { recursive: true })
    await writeFile(join(app.projectFolder, 'tools', folder, 'cli.js'), runInGitBash, 'utf8')
  }
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
  const setup = 'git init; git config user.name Me; git config user.email me@example.com; git config alias.first second; git config alias.second commit; echo ready'
  await typeInTerminal(app, savedOutput(setup, 'init-proof.txt'))
  await expect.poll(() => readProof(app, 'init-proof.txt'), { timeout: 30_000 }).toContain('ready')

  await typeInTerminal(app, savedOutput("node tools/claude-code/cli.js 'git commit --allow-empty -m by-agent; echo finished'", 'chain-proof.txt'))
  await expect.poll(() => readProof(app, 'chain-proof.txt'), { timeout: 30_000 }).toContain('finished')
  expect(await readProof(app, 'chain-proof.txt')).toContain('GIT_BLOCKED')

  await typeInTerminal(app, savedOutput("node tools/claude-code/cli.js 'git first --allow-empty -m by-agent'", 'alias-proof.txt'))
  await expect.poll(() => readProof(app, 'alias-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')

  await typeInTerminal(app, savedOutput("node tools/plain-tool/cli.js 'git commit --allow-empty -m by-me; echo finished'", 'mine-proof.txt'))
  await expect.poll(() => readProof(app, 'mine-proof.txt'), { timeout: 30_000 }).toContain('finished')
  expect(await readProof(app, 'mine-proof.txt')).toContain('by-me')
})

test('asks about an agent that just started, even while the process list is read all the time', async () => {
  test.setTimeout(120_000)
  const agentFolder = join(app.projectFolder, 'tools', 'claude-code')
  await mkdir(agentFolder, { recursive: true })
  await writeFile(
    join(agentFolder, 'cli.js'),
    `require('child_process').execSync('git ${IDENTITY} commit --allow-empty -m by-agent', { stdio: 'inherit' })`,
    'utf8'
  )
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
  await typeInTerminal(app, savedOutput('git init', 'init-proof.txt'))
  await expect.poll(() => readProof(app, 'init-proof.txt'), { timeout: 30_000 }).toContain('Initialized')
  await app.window.evaluate('void setInterval(() => window.api.resources.get().catch(() => undefined), 200)')
  await app.window.waitForTimeout(4000)

  await typeInTerminal(app, savedOutput('node tools/claude-code/cli.js', 'agent-proof.txt'))
  await expect(app.window.getByText('Allow it to commit?')).toBeVisible({ timeout: 30_000 })
  await app.window.getByRole('button', { name: 'Cancel' }).click()
  await expect.poll(() => readProof(app, 'agent-proof.txt'), { timeout: 30_000 }).toContain('GIT_BLOCKED')
})
