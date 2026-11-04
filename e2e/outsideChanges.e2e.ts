import { expect, test } from '@playwright/test'
import { mkdir, readFile, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

test.beforeEach(async () => {
  app = await launchApp({ separateHome: true })
})

test.afterEach(async () => {
  await app.close()
})

test('an open file deleted outside O-BROS is marked and is not saved again by accident', async () => {
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  await app.window.keyboard.press('ControlOrMeta+P')
  await app.window.getByPlaceholder('Go to file by name').fill('notes.txt')
  await app.window.locator('.quick-open-row').first().waitFor({ state: 'visible' })
  await app.window.keyboard.press('Enter')
  await expect(app.window.locator('.cm-content')).toContainText('first line', { timeout: 15_000 })

  const notesPath = join(app.projectFolder, 'notes.txt')
  await rm(notesPath)
  await expect(app.window.getByText('This file was deleted or moved outside O-BROS.')).toBeVisible({ timeout: 15_000 })
  await expect(app.window.locator('.tab.tab-missing')).toHaveCount(1)

  await app.window.locator('.cm-content').click()
  await app.window.keyboard.press('ControlOrMeta+S')
  const dialog = app.window.getByRole('dialog')
  await expect(dialog).toContainText('Save "notes.txt" again?')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(await stat(notesPath).then(() => true, () => false)).toBe(false)

  await app.window.getByRole('button', { name: 'Save again' }).click()
  await dialog.getByRole('button', { name: 'Save again' }).click()
  await expect.poll(() => readFile(notesPath, 'utf8').catch(() => ''), { timeout: 10_000 }).toBe('first line\n')
  await expect(app.window.locator('.tab.tab-missing')).toHaveCount(0, { timeout: 10_000 })
})

test('a selected folder renamed outside O-BROS goes back to its project', async () => {
  await mkdir(join(app.projectFolder, 'alpha'))
  const alpha = app.window.locator('.folder-row').filter({ hasText: 'alpha' }).locator('.row')
  await expect(alpha).toBeVisible({ timeout: 20_000 })
  await alpha.click()
  await expect(alpha).toHaveAttribute('aria-current', 'true')

  await rename(join(app.projectFolder, 'alpha'), join(app.projectFolder, 'renamed'))
  await expect(app.window.getByTitle(app.projectFolder, { exact: true })).toHaveAttribute('aria-current', 'true', { timeout: 15_000 })
})
