import { expect, test } from '@playwright/test'
import { launchApp, type RunningApp } from './launchApp'

const SHOTS = process.env.APPEARANCE_SHOTS

let app: RunningApp

test.beforeEach(async () => {
  app = await launchApp()
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
  for (let count = 1; count <= 4; count += 1) {
    await expect(async () => {
      await app.window.getByTitle('Plain terminal in the selected folder').click()
      await expect(app.window.locator('.tab')).toHaveCount(count, { timeout: 1000 })
    }).toPass({ timeout: 15_000 })
  }
})

test.afterEach(async () => {
  await app.close()
})

function tab(name: string) {
  return app.window.locator('.tab').filter({ has: app.window.locator('.tab-title', { hasText: name }) })
}

function titles() {
  return app.window.locator('.tab-title')
}

function groupHeader() {
  return app.window.locator('.tab-group-header')
}

async function choose(label: string): Promise<void> {
  await app.window.locator('.popup-menu-item', { hasText: label }).click()
}

async function shot(name: string): Promise<void> {
  if (SHOTS !== undefined) {
    await app.window.screenshot({ path: `${SHOTS}/${name}.png` })
  }
}

async function groupSecondAndFourth(): Promise<void> {
  await tab('2').click({ modifiers: ['ControlOrMeta'] })
  await expect(app.window.locator('.tab-selected')).toHaveCount(2)
  await shot('selected')
  await tab('2').click({ button: 'right' })
  await shot('menu')
  await choose('Group 2 terminals…')
  await app.window.getByPlaceholder('Group name').fill('Backend')
  await app.window.keyboard.press('Enter')
  await expect(groupHeader()).toContainText('Backend')
}

test('selected terminals become a group that collapses, pins, and comes back after a restart', async () => {
  await groupSecondAndFourth()
  await expect(titles()).toHaveText(['1', '2', '4', '3'])
  await expect(app.window.locator('.tab-selected')).toHaveCount(0)
  await expect(app.window.locator('.tab-group-row')).toContainText('Backend')

  await groupHeader().click({ button: 'right' })
  await choose('Pin group')
  await expect(titles()).toHaveText(['2', '4', '1', '3'])
  await shot('group')

  await tab('3').click()
  await groupHeader().click()
  await expect(titles()).toHaveText(['1', '3'])
  await expect(groupHeader()).toContainText('2')
  await shot('collapsed')

  await expect.poll(() => app.window.evaluate(() => localStorage.getItem('o-bros.session') ?? '')).toContain('"isCollapsed":true')
  await app.window.reload()
  await expect(groupHeader()).toContainText('Backend')
  await expect(titles()).toHaveText(['1', '3'])
  await groupHeader().click()
  await expect(titles()).toHaveText(['2', '4', '1', '3'])

  await groupHeader().click({ button: 'right' })
  await choose('Close group')
  await expect(titles()).toHaveText(['1', '3'])
  await expect(groupHeader()).toHaveCount(0)
})

test('a pinned terminal stays first and survives Close other tabs and the middle mouse button', async () => {
  await tab('3').click({ button: 'right' })
  await choose('Pin')
  await expect(titles()).toHaveText(['3', '1', '2', '4'])
  await tab('3').click({ button: 'middle' })
  await tab('2').click({ button: 'right' })
  await choose('Close other tabs')
  await expect(titles()).toHaveText(['3', '2'])
  await tab('3').getByTitle('Unpin').click()
  await expect(tab('3').getByTitle('Close tab')).toHaveCount(1)
})

test('dragging a terminal onto a group adds it, and dragging it out removes it', async () => {
  await groupSecondAndFourth()
  await tab('1').dragTo(groupHeader())
  await expect(app.window.locator('.tab-grouped')).toHaveCount(3)
  await tab('1').dragTo(tab('3'))
  await expect(app.window.locator('.tab-grouped')).toHaveCount(2)
  await groupHeader().click({ button: 'right' })
  await choose('Ungroup')
  await expect(groupHeader()).toHaveCount(0)
  await expect(app.window.locator('.tab')).toHaveCount(4)
})

test('terminals can be selected, grouped and pinned from the Projects panel too', async () => {
  const rows = app.window.locator('.side-panel .row-session')
  await rows.nth(0).click()
  await rows.nth(2).click({ modifiers: ['Shift'] })
  await expect(app.window.locator('.row-picked')).toHaveCount(3)
  await rows.nth(1).click({ button: 'right' })
  await choose('Pin 3 terminals')
  await expect(app.window.locator('.row-pin')).toHaveCount(3)
})
