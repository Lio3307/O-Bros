import { expect, test } from '@playwright/test'
import { launchApp, type RunningApp } from './launchApp'

const SHOTS = process.env.APPEARANCE_SHOTS
const LONG_NAME = 'ThisIsAVeryLongTerminalNameWithoutAnySpaces'.repeat(5)
const LONGEST_NAME = 60
const WIDEST_TAB = 220
const SMALLEST_WINDOW = { width: 900, height: 560 }

let app: RunningApp

test.beforeEach(async () => {
  app = await launchApp()
  await app.window.getByTitle(app.projectFolder, { exact: true }).click()
})

test.afterEach(async () => {
  await app.close()
})

async function openTerminals(count: number): Promise<void> {
  for (let opened = 0; opened < count; opened += 1) {
    await expect(async () => {
      await app.window.getByTitle('Plain terminal in the selected folder').click()
      await expect(app.window.locator('.tab')).toHaveCount(opened + 1, { timeout: 1000 })
    }).toPass({ timeout: 15_000 })
  }
}

function tabTitles() {
  return app.window.locator('.tab-title')
}

async function shot(name: string): Promise<void> {
  if (SHOTS !== undefined) {
    await app.window.screenshot({ path: `${SHOTS}/${name}.png` })
  }
}

function partsOutsideTheirBox(): Promise<string[]> {
  return app.window.evaluate(() => {
    const pairs = [
      ['.tab', '.tab-title, .tab-close, .editable-title-input'],
      ['.tab-bar', '.tab-new, .tab-bar-actions button'],
      ['.pane-header', '.pane-title, .pane-actions button, .editable-title-input']
    ]
    const problems: string[] = []
    for (const [boxSelector, partSelector] of pairs) {
      for (const box of document.querySelectorAll(boxSelector)) {
        const outer = box.getBoundingClientRect()
        for (const part of box.querySelectorAll(partSelector)) {
          const inner = part.getBoundingClientRect()
          if (inner.width > 0 && (inner.left < outer.left - 1 || inner.right > outer.right + 1)) {
            problems.push(`${part.className} in ${boxSelector}`)
          }
        }
      }
    }
    if (document.documentElement.scrollWidth > window.innerWidth) {
      problems.push('the window scrolls sideways')
    }
    return problems
  })
}

test('terminals are numbered, a free number is used again, and the tooltip says which terminal it is', async () => {
  await openTerminals(3)
  await expect(tabTitles()).toHaveText(['1', '2', '3'])
  await expect(app.window.locator('.tab').first()).toHaveAttribute('title', `Terminal 1\n${app.projectFolder}`)
  await shot('tabs-numbered')

  await app.window.locator('.tab').nth(1).locator('.tab-close').click()
  await app.window.getByTitle('New terminal', { exact: true }).click()
  await expect(tabTitles()).toHaveText(['1', '3', '2'])
})

test('a tab is renamed from its menu or by double-clicking anywhere on it', async () => {
  await openTerminals(1)
  const tab = app.window.locator('.tab').first()
  const input = tab.locator('.editable-title-input')

  await tab.click({ button: 'right' })
  await app.window.locator('.popup-menu-item', { hasText: 'Rename' }).click()
  await expect(input).toBeFocused()
  await app.window.keyboard.type('build')
  await app.window.keyboard.press('Enter')
  await expect(tabTitles()).toHaveText(['build'])

  await tab.dblclick({ position: { x: 4, y: 18 } })
  await expect(input).toBeFocused()
  await app.window.keyboard.type('not saved')
  await app.window.keyboard.press('Escape')
  await expect(tabTitles()).toHaveText(['build'])
})

test('long names never break the tab bar or the pane headers, even in the smallest window', async () => {
  test.setTimeout(90_000)
  await app.application.evaluate(({ BrowserWindow }, size) => {
    const window = BrowserWindow.getAllWindows()[0]
    window.unmaximize()
    window.setSize(size.width, size.height)
  }, SMALLEST_WINDOW)
  await expect.poll(() => app.window.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(SMALLEST_WINDOW.width)
  await openTerminals(6)
  await expect(tabTitles()).toHaveText(['1', '2', '3', '4', '5', '6'])

  const active = app.window.locator('.tab-active')
  await active.dblclick({ position: { x: 4, y: 18 } })
  await active.locator('.editable-title-input').fill(LONG_NAME)
  expect(await partsOutsideTheirBox()).toEqual([])
  await app.window.keyboard.press('Enter')
  await expect(active.locator('.tab-title')).toHaveText(LONG_NAME.slice(0, LONGEST_NAME))
  expect((await active.boundingBox())?.width).toBeLessThanOrEqual(WIDEST_TAB)
  expect(await partsOutsideTheirBox()).toEqual([])
  await expect(active.locator('.tab-close')).toBeInViewport({ ratio: 1 })
  await shot('tabs-long-name')

  await app.application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1300, 700))
  await expect.poll(() => app.window.evaluate(() => window.innerWidth)).toBeGreaterThan(SMALLEST_WINDOW.width)
  await app.application.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0].setSize(size.width, size.height), SMALLEST_WINDOW)
  await expect.poll(() => app.window.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(SMALLEST_WINDOW.width)
  await expect(active.locator('.tab-close')).toBeInViewport({ ratio: 1 })

  await app.window.locator('.tab-bar-actions').getByTitle(/^Split right/).click()
  await expect(app.window.locator('.pane-title').first()).toHaveText(LONG_NAME.slice(0, LONGEST_NAME))
  expect(await partsOutsideTheirBox()).toEqual([])
  await app.window.locator('.pane-title').last().dblclick()
  await app.window.locator('.pane-header .editable-title-input').fill(LONG_NAME)
  expect(await partsOutsideTheirBox()).toEqual([])
  await app.window.keyboard.press('Enter')
  expect(await partsOutsideTheirBox()).toEqual([])
  await shot('panes-long-name')

  await app.window.keyboard.press('ControlOrMeta+Shift+L')
  const list = app.window.locator('.quick-open')
  await expect(list).toBeVisible()
  expect(await list.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await shot('terminal-list-long-name')
})
