import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

const FAKE_AGENT = "require('child_process').spawn(process.execPath, ['helper-server.cjs'], { stdio: 'ignore' })\nsetInterval(() => undefined, 1000)\n"
const HELPER = 'setInterval(() => undefined, 1000)\n'

let app: RunningApp

test.afterEach(async () => {
  await app.close()
})

test('the close question names what is still running instead of raw command lines', async () => {
  test.setTimeout(90_000)
  app = await launchApp()
  await writeFile(join(app.projectFolder, 'fake-agent.cjs'), FAKE_AGENT, 'utf8')
  await writeFile(join(app.projectFolder, 'helper-server.cjs'), HELPER, 'utf8')
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.waitForTimeout(2500)
  await app.window.keyboard.type('node fake-agent.cjs')
  await app.window.keyboard.press('Enter')
  await app.window.waitForTimeout(3000)

  await app.application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  const dialog = app.window.getByRole('dialog')
  await expect(dialog).toContainText('Close O-BROS?', { timeout: 30_000 })
  const row = dialog.locator('.close-task')
  await expect(row.locator('.modal-item-title')).toHaveText('fake-agent')
  await expect(row.locator('.close-task-folder')).toHaveText('sample-project')
  await expect(row.locator('.close-task-detail')).toHaveText('Also running helper-server.')
  await expect(dialog).not.toContainText(' / ')
  if (process.env.APPEARANCE_SHOTS !== undefined) {
    await app.window.screenshot({ path: `${process.env.APPEARANCE_SHOTS}/close-dialog.png` })
  }
  const text = (await dialog.textContent()) ?? ''
  expect(text).not.toContain('node.exe')
  expect(text).not.toContain(':\\')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
})

test('quitting asks first, and Cancel keeps programs running and lets new terminals open', async () => {
  test.setTimeout(90_000)
  app = await launchApp()
  await writeFile(join(app.projectFolder, 'fake-agent.cjs'), FAKE_AGENT, 'utf8')
  await writeFile(join(app.projectFolder, 'helper-server.cjs'), HELPER, 'utf8')
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.waitForTimeout(2500)
  await app.window.keyboard.type('node fake-agent.cjs')
  await app.window.keyboard.press('Enter')
  await app.window.waitForTimeout(3000)

  await app.application.evaluate(({ app: electronApp }) => electronApp.quit())
  const dialog = app.window.getByRole('dialog')
  await expect(dialog).toContainText('fake-agent', { timeout: 30_000 })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)

  const runningPrograms = () => app.window.evaluate<string[]>('window.api.app.listRunningTasks().then((tasks) => tasks.map((task) => task.program))')
  await expect.poll(runningPrograms, { timeout: 30_000 }).toEqual(['fake-agent'])
  await app.window.getByTitle('New terminal', { exact: true }).click()
  const openTerminals = () => app.window.evaluate<number>('window.api.resources.get().then((snapshot) => snapshot.terminals.length)')
  await expect.poll(openTerminals, { timeout: 30_000 }).toBe(2)
})

interface CloseChecks {
  started: number
  finish: (() => void)[]
}

test('a slow check says what it is doing, can be cancelled for good, and can be skipped', async () => {
  app = await launchApp()
  await app.application.evaluate(({ ipcMain }) => {
    const checks: CloseChecks = { started: 0, finish: [] }
    Object.assign(globalThis, { closeChecks: checks })
    ipcMain.removeHandler('app:listRunningTasks')
    ipcMain.handle('app:listRunningTasks', () => {
      checks.started += 1
      return new Promise((resolve) => checks.finish.push(() => resolve([])))
    })
  })
  const pressX = () => app.application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
  const dialog = app.window.getByRole('dialog')

  await pressX()
  await pressX()
  await expect(dialog).toContainText('Checking what is still running…')
  expect(await app.application.evaluate(() => (globalThis as unknown as { closeChecks: CloseChecks }).closeChecks.started)).toBe(1)
  if (process.env.APPEARANCE_SHOTS !== undefined) {
    await app.window.screenshot({ path: `${process.env.APPEARANCE_SHOTS}/close-checking.png`, animations: 'disabled' })
  }
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  await app.application.evaluate(() => (globalThis as unknown as { closeChecks: CloseChecks }).closeChecks.finish[0]())
  await app.window.waitForTimeout(1000)
  await expect(app.window.locator('.rail')).toBeVisible()

  await pressX()
  await expect(dialog).toContainText('Checking what is still running…')
  const closed = app.window.waitForEvent('close')
  await dialog.getByRole('button', { name: 'Stop everything and close' }).click()
  await closed
})

test('the window still closes when the app inside does not answer', async () => {
  app = await launchApp()
  await app.application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.loadURL('about:blank'))
  const closed = app.application.evaluate(
    ({ BrowserWindow }) =>
      new Promise<boolean>((resolve) => {
        const window = BrowserWindow.getAllWindows()[0]
        window.once('closed', () => resolve(true))
        window.close()
      })
  )
  expect(await closed).toBe(true)
})
