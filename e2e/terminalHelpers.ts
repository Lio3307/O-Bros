import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { RunningApp } from './launchApp'

export function readProof(app: RunningApp, fileName: string): Promise<string> {
  return readFile(join(app.projectFolder, fileName), 'utf8').catch(() => '')
}

export function savedOutput(command: string, fileName: string): string {
  return process.platform === 'win32' ? `${command} 2>&1 | Out-File -Encoding ascii ${fileName}` : `${command} > ${fileName} 2>&1`
}

export async function typeLine(app: RunningApp, text: string): Promise<void> {
  await app.window.keyboard.type(text)
  await app.window.keyboard.press('Enter')
}

export async function typeInTerminal(app: RunningApp, command: string): Promise<void> {
  await app.window.locator('.workspace .xterm-helper-textarea').first().focus()
  await typeLine(app, command)
}
