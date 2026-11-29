import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

const DEV_SERVER = `const say = () => console.log('compiling page')
const burst = setInterval(say, 1000)
setTimeout(() => clearInterval(burst), 10000)
setTimeout(() => setInterval(say, 1000), 16000)
setInterval(() => {}, 1000)`
const REPAINTING_TOOL = `const draw = () => { process.stdout.write('\\x1b[2J\\x1b[H'); for (let row = 0; row < 30; row++) console.log('row', row, '.'.repeat(60)) }
draw()
const animate = () => { let frames = 0; const timer = setInterval(() => { process.stdout.write('\\rworking ' + frames); if (++frames === 34) clearInterval(timer) }, 300) }
animate()
process.stdout.on('resize', () => { draw(); animate() })
setInterval(() => {}, 1000)`
const SHELL_AGENT_COMMAND = process.platform === 'win32' ? 'powershell -NoLogo' : 'bash'
const SLOW_JOB = `let count = 0
const timer = setInterval(() => { console.log('step', ++count); if (count === 10) clearInterval(timer) }, 1000)`

function notices(): Promise<{ title: string; body: string }[]> {
  return app.window.evaluate(() => (window as unknown as { notices: { title: string; body: string }[] }).notices)
}

function catchNotices(): Promise<void> {
  return app.window.evaluate(() => {
    const seen: { title: string; body: string }[] = []
    ;(window as unknown as { notices: typeof seen }).notices = seen
    window.Notification = class {
      constructor(title: string, options?: NotificationOptions) {
        seen.push({ title, body: options?.body ?? '' })
        ;(window as unknown as { lastNotice: unknown }).lastNotice = this
      }
    } as unknown as typeof Notification
  })
}

async function typeLine(text: string): Promise<void> {
  await app.window.keyboard.type(text)
  await app.window.keyboard.press('Enter')
}

async function openPlainTerminal(): Promise<void> {
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.waitForTimeout(3000)
}

test.beforeEach(async () => {
  app = await launchApp()
  await writeFile(join(app.projectFolder, 'dev.js'), DEV_SERVER)
  await writeFile(join(app.projectFolder, 'job.js'), SLOW_JOB)
  await writeFile(join(app.projectFolder, 'tool.js'), REPAINTING_TOOL)
  await catchNotices()
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
})

test.afterEach(async () => {
  await app.close()
})

test('notifies for a command that ended, never for a running dev server or an unsent prompt', async () => {
  test.setTimeout(120_000)
  const tabs = app.window.locator('.tab')
  await openPlainTerminal()
  await openPlainTerminal()
  await expect(tabs).toHaveCount(2)

  await tabs.nth(0).click()
  await app.window.keyboard.type('node dev.js')
  await app.window.keyboard.press('Enter')
  await app.window.waitForTimeout(500)
  await tabs.nth(1).click()
  await app.window.waitForTimeout(24_000)
  expect(await notices()).toEqual([])

  await tabs.nth(0).click()
  await app.window.keyboard.press('Control+c')
  await app.window.waitForTimeout(1500)
  for (const letter of 'a prompt I have not sent yet') {
    await app.window.keyboard.type(letter)
    await app.window.waitForTimeout(350)
  }
  await tabs.nth(1).click()
  await app.window.waitForTimeout(7000)
  expect(await notices()).toEqual([])

  await tabs.nth(0).click()
  await app.window.keyboard.press('Control+c')
  await app.window.keyboard.type('node job.js')
  await app.window.keyboard.press('Enter')
  await app.window.waitForTimeout(500)
  await tabs.nth(1).click()
  await expect.poll(notices, { timeout: 30_000 }).toHaveLength(1)
  const [notice] = await notices()
  expect(notice.title).toBe('Command finished')
  expect(notice.body).toContain('In ')
})

test('two panes that look alike: the notice names the pane, and clicking it goes to that pane', async () => {
  test.setTimeout(120_000)
  const tabs = app.window.locator('.tab')
  await openPlainTerminal()
  await app.window.locator('button[title^="Split right"]').first().click()
  const panes = app.window.locator('.pane-frame')
  await expect(panes).toHaveCount(2)
  await app.window.waitForTimeout(3000)
  const jobPaneTitle = (await panes.nth(0).locator('.pane-title').textContent()) ?? ''

  await panes.nth(0).locator('.xterm').click()
  await app.window.keyboard.type('node job.js')
  await app.window.keyboard.press('Enter')
  await panes.nth(1).locator('.xterm').click()
  await openPlainTerminal()
  await expect(tabs).toHaveCount(2)

  await expect.poll(notices, { timeout: 30_000 }).toHaveLength(1)
  const [notice] = await notices()
  expect(notice.title).toBe(`Command finished: Terminal ${jobPaneTitle}`)

  await app.window.evaluate(() => (window as unknown as { lastNotice: { onclick: () => void } }).lastNotice.onclick())
  const focusedPane = app.window.locator('.pane-frame-focused')
  await expect(focusedPane).toHaveCount(1)
  await expect(focusedPane.locator('.pane-title')).toHaveText(jobPaneTitle)
  await expect.poll(() => focusedPane.evaluate((frame) => frame.contains(document.activeElement))).toBe(true)
})

test('a busy workspace stays quiet while you switch between tabs and split panes without running anything long', async () => {
  test.setTimeout(180_000)
  await app.window.evaluate((launchers) => {
    localStorage.setItem('o-bros.agentLaunchers', launchers)
    localStorage.setItem('o-bros.shownAgents', JSON.stringify(['shell-agent']))
  }, JSON.stringify([{ id: 'shell-agent', name: 'ShellAgent', command: SHELL_AGENT_COMMAND }]))
  await app.window.reload()
  await app.window.waitForSelector('.rail')
  await catchNotices()
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  const tabs = app.window.locator('.tab')
  const panes = app.window.locator('.pane-slot:not(.pane-slot-hidden) .pane-frame')

  await openPlainTerminal()
  await app.window.locator('.tab-bar-actions').getByTitle(/^Split right/).click()
  await panes.nth(1).locator('button[title^="Split right"]').click()
  await expect(panes).toHaveCount(3)
  await app.window.waitForTimeout(3000)
  const commands = ['node tool.js', 'dir', 'echo hello']
  for (const [index, command] of commands.entries()) {
    await panes.nth(index).locator('.xterm').click()
    await typeLine(command)
  }
  for (let count = 0; count < 3; count++) {
    await openPlainTerminal()
    await typeLine('dir')
  }
  await app.window.getByRole('button', { name: 'ShellAgent', exact: true }).click()
  await expect(tabs).toHaveCount(5)
  await app.window.waitForTimeout(6000)
  await typeLine('echo hi')
  await app.window.waitForTimeout(8000)

  for (let round = 0; round < 24; round++) {
    await tabs.nth((round * 3) % 5).click()
    await app.window.waitForTimeout(round % 4 === 0 ? 5000 : 700)
  }
  await app.window.waitForTimeout(10_000)
  expect(await notices()).toEqual([])
})
