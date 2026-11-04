import { expect, test } from '@playwright/test'
import { mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

function isThere(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false
  )
}

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true })
})

test.afterEach(async () => {
  await app.close()
})

test('renames, moves and guards folders in the Projects panel', async () => {
  test.setTimeout(90_000)
  await mkdir(join(app.projectFolder, 'alpha'))
  await mkdir(join(app.projectFolder, 'beta'))
  const folderRow = (name: string) => app.window.locator('.folder-row').filter({ hasText: name }).locator('.row')
  await expect(folderRow('alpha')).toBeVisible({ timeout: 20_000 })

  await folderRow('alpha').click({ button: 'right' })
  await app.window.locator('.popup-menu').getByRole('button', { name: 'Rename' }).click()
  const dialog = app.window.getByRole('dialog')
  await expect(dialog).toContainText('Rename folder')
  await expect(dialog).toContainText(join(app.projectFolder, 'alpha'))
  const name = dialog.getByRole('textbox')
  await expect(dialog.getByRole('button', { name: 'Rename' })).toBeDisabled()
  await name.fill('bad:name')
  await expect(dialog).toContainText('A name cannot contain')
  await expect(dialog.getByRole('button', { name: 'Rename' })).toBeDisabled()
  await name.fill('alpha-two')
  await dialog.getByRole('button', { name: 'Rename' }).click()
  await expect.poll(() => isThere(join(app.projectFolder, 'alpha-two')), { timeout: 10_000 }).toBe(true)
  await expect(folderRow('alpha-two')).toBeVisible({ timeout: 10_000 })

  await folderRow('alpha-two').dragTo(folderRow('beta'), { force: true })
  const confirm = app.window.getByRole('dialog')
  await expect(confirm).toContainText('Move "alpha-two" into "beta"?')
  await confirm.getByRole('button', { name: 'Move' }).click()
  await expect.poll(() => isThere(join(app.projectFolder, 'beta', 'alpha-two')), { timeout: 10_000 }).toBe(true)
  expect(await isThere(join(app.projectFolder, 'alpha-two'))).toBe(false)

  await folderRow('beta').click()
  await app.window.getByTitle('Plain terminal in the selected folder').click()
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
  await folderRow('beta').focus()
  await app.window.keyboard.press('Delete')
  await expect(dialog).toContainText('Delete folder "beta"?')
  await expect(dialog).toContainText('everything inside it')
  await expect(dialog).toContainText('1 terminal is open in this folder')
  await dialog.getByRole('button', { name: 'Move to Recycle Bin' }).click()
  await expect(app.window.getByText('Close the 1 terminal open in "beta"', { exact: false })).toBeVisible()
  expect(await isThere(join(app.projectFolder, 'beta'))).toBe(true)
})
