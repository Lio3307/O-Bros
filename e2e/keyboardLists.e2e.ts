import { expect, test } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'

let app: RunningApp

test.beforeEach(async () => {
  app = await launchApp()
  const project = app.projectFolder
  const git = (...args: string[]) => spawnSync('git', args, { cwd: project, windowsHide: true })
  git('init', '-q', '-b', 'main')
  git('-c', 'user.name=T', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', 'base')
  for (let index = 0; index < 60; index += 1) {
    const number = String(index).padStart(2, '0')
    git('branch', `feature-${number}`)
    await writeFile(join(project, `file-${number}.txt`), 'x', 'utf8')
  }
  await app.window.reload()
  await app.window.waitForSelector('.rail')
  await app.window.getByTitle(project, { exact: true }).click()
})

test.afterEach(async () => {
  await app.close()
})

function selectedRow(listSelector: string, rowSelector: string) {
  return app.window.evaluate(
    ([listSel, rowSel]) => {
      const list = document.querySelector(listSel)
      const row = list?.querySelector(rowSel)
      if (list === null || list === undefined || row === null || row === undefined) {
        return { index: -1, isVisible: false }
      }
      const listBox = list.getBoundingClientRect()
      const rowBox = row.getBoundingClientRect()
      return {
        index: [...list.querySelectorAll('button')].indexOf(row as HTMLButtonElement),
        isVisible: rowBox.top >= listBox.top - 1 && rowBox.bottom <= listBox.bottom + 1
      }
    },
    [listSelector, rowSelector]
  )
}

async function expectArrowKeysFollowed(listSelector: string, rowSelector: string, key: 'ArrowDown' | 'ArrowUp', presses: number) {
  const box = await app.window.locator(listSelector).boundingBox()
  await app.window.mouse.move((box?.x ?? 0) + 40, (box?.y ?? 0) + (box?.height ?? 0) / 2)
  await app.window.waitForTimeout(200)
  const start = (await selectedRow(listSelector, rowSelector)).index
  const step = key === 'ArrowDown' ? 1 : -1
  for (let press = 1; press <= presses; press += 1) {
    await app.window.keyboard.press(key)
    await app.window.waitForTimeout(60)
    expect(await selectedRow(listSelector, rowSelector), `after ${press} presses`).toEqual({ index: start + press * step, isVisible: true })
  }
}

test('the arrow keys move one row at a time and keep it in view, even with the mouse over the list', async () => {
  test.setTimeout(120_000)
  await app.window.locator('.rail').getByTitle('Changes', { exact: false }).first().click()
  await app.window.locator('.branch-switch').click()
  await app.window.locator('.combobox-list').waitFor()
  await expectArrowKeysFollowed('.combobox-list', '.combobox-option-highlighted', 'ArrowUp', 30)
  await app.window.keyboard.press('Escape')

  await app.window.keyboard.press('ControlOrMeta+P')
  await app.window.getByPlaceholder('Go to file by name').fill('file')
  await app.window.locator('.quick-open-row').nth(40).waitFor()
  await expectArrowKeysFollowed('.quick-open-results', '.quick-open-row-selected', 'ArrowDown', 30)
  await app.window.keyboard.press('Escape')
})
