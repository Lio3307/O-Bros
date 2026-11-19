import { expect, test } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

const SOURCE = 'const count = 1\nconsole.log(count, count)\nconst other = 2\n'

let app: RunningApp

test.afterEach(async () => {
  await app.close()
})

async function openSample(): Promise<void> {
  await writeFile(join(app.projectFolder, 'sample.js'), SOURCE, 'utf8')
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.keyboard.press('ControlOrMeta+P')
  await app.window.getByPlaceholder('Go to file by name').fill('sample.js')
  await app.window.locator('.quick-open-row').first().waitFor({ state: 'visible' })
  await app.window.keyboard.press('Enter')
  await expect(app.window.locator('.cm-content')).toContainText('console.log')
  await app.window.locator('.cm-content').click()
  await app.window.keyboard.press('ControlOrMeta+Home')
  for (let step = 0; step < 8; step += 1) {
    await app.window.keyboard.press('ArrowRight')
  }
}

test('Ctrl+Shift+D selects every match of a name in the editor so it can be renamed at once', async () => {
  app = await launchApp()
  await openSample()

  await app.window.keyboard.press('ControlOrMeta+Shift+D')
  await expect(app.window.locator('.cm-selectionBackground')).toHaveCount(3)
  await app.window.keyboard.type('total')
  await expect(app.window.locator('.cm-content')).toContainText('const total = 1')
  await expect(app.window.locator('.cm-content')).toContainText('console.log(total, total)')

  await app.window.keyboard.press('Escape')
  await app.window.keyboard.press('Escape')
  await app.window.keyboard.press('Alt+ArrowDown')
  await expect(app.window.locator('.cm-line').first()).toContainText('console.log(total, total)')
  await app.window.keyboard.press('ControlOrMeta+/')
  await expect(app.window.locator('.cm-line').nth(1)).toContainText('// const total = 1')
  await app.window.keyboard.press('ControlOrMeta+S')
})

test('an editor shortcut changed in Settings works in the editor right away', async () => {
  app = await launchApp()
  await app.window.keyboard.press('ControlOrMeta+,')
  await app.window.getByRole('button', { name: 'Shortcuts', exact: true }).click()
  const row = app.window.locator('.table-row').filter({ hasText: 'Select every match' })
  await row.getByRole('button', { name: 'Ctrl+Shift+D' }).click()
  await app.window.keyboard.press('Control+Alt+M')
  await expect(row).toContainText('AltGr')
  await app.window.keyboard.press('Control+Shift+Y')
  await expect(row.getByRole('button', { name: 'Ctrl+Shift+Y' })).toBeVisible()

  await app.window.keyboard.press('ControlOrMeta+1')
  await openSample()
  await app.window.keyboard.press('Control+Shift+Y')
  await expect(app.window.locator('.cm-selectionBackground')).toHaveCount(3)
})
