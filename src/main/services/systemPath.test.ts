import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readRegistryKey } from './registry'
import { addNewlyInstalledFoldersToPath } from './systemPath'

vi.mock('./registry', () => ({ readRegistryKey: vi.fn() }))

const realPlatform = process.platform

beforeEach(() => {
  Object.defineProperty(process, 'platform', { value: 'win32' })
  vi.stubEnv('PATH', 'C:\\Windows')
  vi.mocked(readRegistryKey).mockReset()
})

afterEach(() => {
  Object.defineProperty(process, 'platform', { value: realPlatform })
  vi.unstubAllEnvs()
})

it('adds folders of programs installed later, also behind a variable that is new', async () => {
  vi.mocked(readRegistryKey).mockImplementation(async (key): Promise<Record<string, string>> => (key.startsWith('HKCU') ? { path: '%NEW_TOOL_HOME%\\bin', new_tool_home: 'D:\\Tool' } : { path: 'C:\\Windows;C:\\Program Files\\nodejs\\' }))
  await addNewlyInstalledFoldersToPath()
  expect(process.env.PATH).toBe('C:\\Windows;C:\\Program Files\\nodejs\\;D:\\Tool\\bin')
})

it('reads the registry once when many terminals start together', async () => {
  vi.mocked(readRegistryKey).mockResolvedValue({ path: 'C:\\New' })
  await Promise.all([addNewlyInstalledFoldersToPath(), addNewlyInstalledFoldersToPath(), addNewlyInstalledFoldersToPath()])
  expect(readRegistryKey).toHaveBeenCalledTimes(2)
  expect(process.env.PATH).toBe('C:\\Windows;C:\\New')
})
