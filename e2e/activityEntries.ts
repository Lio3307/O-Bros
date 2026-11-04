import { expect } from '@playwright/test'
import type { ActivityEntry } from '../src/shared/activity'
import type { RunningApp } from './launchApp'

function lineOf(entry: ActivityEntry): string {
  return [entry.agentCommand, entry.text, entry.detail ?? '', entry.outcome ?? ''].join(' ')
}

function readActivity(app: RunningApp): Promise<ActivityEntry[]> {
  return app.window.evaluate(() => (window as unknown as { api: { activity: { list: () => Promise<ActivityEntry[]> } } }).api.activity.list())
}

export function countActivity(app: RunningApp, words: string[]): Promise<number> {
  return readActivity(app).then((entries) => entries.filter((entry) => words.every((word) => lineOf(entry).includes(word))).length)
}

export async function expectActivity(app: RunningApp, words: string[], count = 1): Promise<void> {
  await expect
    .poll(() => countActivity(app, words), { timeout: 15_000 })
    .toBe(count)
}
