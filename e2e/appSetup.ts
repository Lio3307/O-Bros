import { expect } from '@playwright/test'
import { access } from 'node:fs/promises'
import type { RunningApp } from './launchApp'

type AppWindow = Pick<RunningApp, 'window'>

interface SavedLauncher {
  id: string
  name: string
  command: string
}

export async function chooseInDialog(app: RunningApp, path: string): Promise<void> {
  await app.application.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [chosen] })
  }, path)
}

export async function reloadApp(app: AppWindow): Promise<void> {
  await app.window.reload()
  await app.window.waitForSelector('.rail')
}

export async function saveLaunchers(app: AppWindow, launchers: SavedLauncher[], shownIds: string[] | null = null): Promise<void> {
  await app.window.evaluate(
    ({ saved, shown }) => {
      localStorage.setItem('o-bros.agentLaunchers', saved)
      if (shown !== null) {
        localStorage.setItem('o-bros.shownAgents', shown)
      }
    },
    { saved: JSON.stringify(launchers), shown: shownIds === null ? null : JSON.stringify(shownIds) }
  )
}

export async function showShellAgent(app: AppWindow, command: string): Promise<void> {
  await saveLaunchers(app, [{ id: 'shell-agent', name: 'ShellAgent', command }], ['shell-agent'])
  await reloadApp(app)
}

export async function selectProject(app: RunningApp, folder = app.projectFolder): Promise<void> {
  await app.window.getByTitle(folder, { exact: true }).click()
}

export async function openPlainTerminal(app: AppWindow): Promise<void> {
  await app.window.getByTitle('Plain terminal in the selected folder').click()
}

export async function openTerminalIn(app: RunningApp, folder = app.projectFolder): Promise<void> {
  await selectProject(app, folder)
  await openPlainTerminal(app)
  await app.window.locator('.workspace .xterm-helper-textarea').first().waitFor({ state: 'attached' })
}

export async function openSettings(app: AppWindow, page: string): Promise<void> {
  await app.window.getByTitle('Settings', { exact: true }).click()
  await app.window.locator('.side-panel').getByRole('button', { name: page, exact: true }).click()
}

export async function quickOpen(app: AppWindow, name: string): Promise<void> {
  await app.window.keyboard.press('ControlOrMeta+P')
  await app.window.getByPlaceholder('Go to file by name').fill(name)
  await app.window.locator('.quick-open-row', { hasText: name }).first().waitFor({ state: 'visible' })
  await app.window.keyboard.press('Enter')
}

export async function installSharedSkill(app: AppWindow): Promise<void> {
  await openSettings(app, 'Team (wot)')
  const sharedRow = app.window.locator('.table-row', { hasText: 'Shared skills folder' })
  await sharedRow.getByRole('button', { name: 'Install' }).click()
  await expect(sharedRow.getByRole('button', { name: 'Remove' })).toBeVisible({ timeout: 15_000 })
  await app.window.getByTitle('Projects').click()
}

export async function fileExists(filePath: string): Promise<boolean> {
  return access(filePath).then(
    () => true,
    () => false
  )
}

export async function saveShot(app: AppWindow, folder: string | undefined, name: string): Promise<void> {
  if (folder !== undefined) {
    await app.window.screenshot({ path: `${folder}/${name}.png` })
  }
}
