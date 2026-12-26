import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { repositorySearchDepthOf } from '../shared/repositorySearch'
import { historyKeepDaysOf } from '../shared/universalHistory'
import { readJsonIfExists, writeJson } from './services/fileSystem'

interface Settings {
  projectRoots: string[]
  useHardwareAcceleration: boolean
  conversationFolder: string | null
  repositorySearchDepth: number
  historyFolder: string | null
  historyKeepDays: number | null
  trustedFolders: string[]
}

function settingsFilePath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

function withDefaults(saved: Partial<Settings> | null): Settings {
  return {
    projectRoots: saved?.projectRoots ?? [],
    useHardwareAcceleration: saved?.useHardwareAcceleration !== false,
    conversationFolder: typeof saved?.conversationFolder === 'string' ? saved.conversationFolder : null,
    repositorySearchDepth: repositorySearchDepthOf(saved?.repositorySearchDepth),
    historyFolder: typeof saved?.historyFolder === 'string' ? saved.historyFolder : null,
    historyKeepDays: historyKeepDaysOf(saved?.historyKeepDays),
    trustedFolders: Array.isArray(saved?.trustedFolders) ? saved.trustedFolders.filter((folder) => typeof folder === 'string') : []
  }
}

export async function loadSettings(): Promise<Settings> {
  return withDefaults(await readJsonIfExists<Partial<Settings>>(settingsFilePath()))
}

export function loadSettingsBeforeStart(): Settings {
  try {
    return withDefaults(JSON.parse(readFileSync(settingsFilePath(), 'utf8')) as Partial<Settings>)
  } catch {
    return withDefaults(null)
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await writeJson(settingsFilePath(), settings, 2)
}
