import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp } from './launchApp'

test('a freeze is written to the log with the memory that was free', async () => {
  const app = await launchApp()
  try {
    const logFolder = await app.application.evaluate(({ app: electronApp }) => electronApp.getPath('logs'))
    expect(logFolder).toContain('o-bros-e2e-')
    const readLog = () => readFile(join(logFolder, 'o-bros.log'), 'utf8').catch(() => '')
    await app.window.waitForTimeout(1500)

    await app.window.evaluate(() => {
      const until = Date.now() + 2500
      while (Date.now() < until);
    })
    await expect.poll(readLog, { timeout: 10_000 }).toContain('Freeze: the window stopped for')

    await app.application.evaluate(() => {
      const until = Date.now() + 2500
      while (Date.now() < until);
    })
    await expect.poll(readLog, { timeout: 10_000 }).toContain('Freeze: the main process stopped for')
    expect(await readLog()).toContain('Free memory:')
  } finally {
    await app.close()
  }
})
