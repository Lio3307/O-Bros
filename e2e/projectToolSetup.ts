import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { reloadApp } from './appSetup'
import type { RunningApp } from './launchApp'

export async function installProjectTool(app: RunningApp, name: string, source: string): Promise<void> {
  const folder = join(app.projectFolder, 'node_modules', name)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'package.json'), JSON.stringify({ name, bin: { [name]: './run.cjs' } }))
  await writeFile(join(folder, 'run.cjs'), source)
}

export async function listProjectTools(app: RunningApp, names: string[]): Promise<void> {
  const devDependencies = Object.fromEntries(names.map((name) => [name, '*']))
  await writeFile(join(app.projectFolder, 'package.json'), JSON.stringify({ devDependencies }))
}

export function trustQuestion(app: RunningApp) {
  return app.window.locator('.modal', { hasText: 'Do you trust this folder?' })
}

export async function reloadAndTrust(app: RunningApp): Promise<void> {
  await reloadApp(app)
  await trustQuestion(app).getByRole('button', { name: 'Trust this folder' }).click()
  await trustQuestion(app).waitFor({ state: 'detached' })
}
