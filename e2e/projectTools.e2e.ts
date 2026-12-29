import { openTerminalIn, quickOpen, reloadApp } from './appSetup'
import { expect, test } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'
import { installProjectTool, listProjectTools, reloadAndTrust, trustQuestion } from './projectToolSetup'

const FAKE_ESLINT = `let text = ''
process.stdin.on('data', (chunk) => { text += chunk }).on('end', () => {
  const messages = text.includes('debugger') ? [{ ruleId: 'no-debugger', severity: 2, message: 'Unexpected debugger statement.', line: 1, column: 1, endLine: 1, endColumn: 9 }] : []
  console.log(JSON.stringify([{ filePath: 'x', messages }]))
})
`
const FAKE_PRETTIER = "let text = ''\nprocess.stdin.on('data', (chunk) => { text += chunk }).on('end', () => process.stdout.write(text.trim() + ' // formatted\\n'))\n"

let app: RunningApp

async function prepareProject(tools: string[], content: string): Promise<void> {
  app = await launchApp()
  await installProjectTool(app, 'eslint', FAKE_ESLINT)
  await installProjectTool(app, 'prettier', FAKE_PRETTIER)
  await listProjectTools(app, tools)
  await mkdir(join(app.projectFolder, 'src'))
  await writeFile(join(app.projectFolder, 'src', 'main.js'), content)
}

async function openMainFile(): Promise<void> {
  await quickOpen(app, 'main.js')
  await app.window.locator('.cm-content').click()
}

const problems = () => app.window.locator('.cm-lintRange-error')

test.afterEach(async () => {
  await app.close()
})

async function typeOverAndSaveLater(text: string): Promise<void> {
  await app.window.keyboard.press('ControlOrMeta+A')
  await app.window.keyboard.type(text)
  await app.window.waitForTimeout(1500)
  await app.window.keyboard.press('ControlOrMeta+S')
}

test('a project that uses ESLint and Prettier is checked and formatted with its own copies once it is trusted', async () => {
  test.setTimeout(90_000)
  await prepareProject(['eslint', 'prettier'], 'const fine = 1\n')
  await reloadApp(app)
  await expect(trustQuestion(app)).toContainText('Its own code checker or formatter: eslint')
  await expect(trustQuestion(app)).toContainText('Its own code checker or formatter: prettier')
  await reloadAndTrust(app)
  await openMainFile()
  await app.window.waitForTimeout(2500)

  await typeOverAndSaveLater('debugger')
  await expect(problems()).toHaveCount(1, { timeout: 10_000 })
  await typeOverAndSaveLater('const fine = 2')
  await expect(problems()).toHaveCount(0, { timeout: 10_000 })
  await app.window.keyboard.press('Shift+Alt+F')
  await expect(app.window.locator('.cm-content')).toContainText('// formatted', { timeout: 20_000 })
})

test('nothing runs in a project that does not list the tools, or before it is trusted', async () => {
  test.setTimeout(90_000)
  await prepareProject([], 'debugger\n')
  await openTerminalIn(app)
  await openMainFile()
  await app.window.keyboard.press('ControlOrMeta+S')
  await app.window.keyboard.press('Shift+Alt+F')
  await expect(app.window.getByText('This project does not use Prettier or oxfmt')).toBeVisible()

  await listProjectTools(app, ['eslint', 'prettier'])
  await app.window.keyboard.press('ControlOrMeta+S')
  await app.window.keyboard.press('Shift+Alt+F')
  await expect(trustQuestion(app)).toContainText('prettier')
  await trustQuestion(app).getByRole('button', { name: 'Keep it off' }).click()
  await app.window.waitForTimeout(1500)
  await expect(problems()).toHaveCount(0)
  expect(await readFile(join(app.projectFolder, 'src', 'main.js'), 'utf8')).toBe('debugger\n')
})
