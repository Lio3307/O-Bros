import { expect, it, vi } from 'vitest'
import type { WebContents } from 'electron'

const pty = vi.hoisted(() => ({ exitListeners: [] as ((event: { exitCode: number }) => void)[] }))

vi.mock('@lydell/node-pty', () => ({
  spawn: () => ({
    pid: 10,
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(),
    onData: vi.fn(),
    onExit: (listener: (event: { exitCode: number }) => void) => pty.exitListeners.push(listener)
  })
}))
vi.mock('./systemPath', () => ({ addNewlyInstalledFoldersToPath: () => Promise.resolve() }))
vi.mock('./customProviders/providerKeys', () => ({ customProviderEnvironment: () => Promise.resolve({}) }))
vi.mock('./wot/wotEnvironment', () => ({ withWotEnvironment: (environment: Record<string, string>) => environment }))
vi.mock('./wot/memberRuns', () => ({ isRunMember: () => false, attachRunPane: vi.fn() }))
vi.mock('./activity/activityLog', () => ({ recordActivity: () => Promise.resolve() }))
vi.mock('./processTree', () => ({ endProcessTreesNow: vi.fn() }))

const { createTerminal, killAllTerminals, waitForTerminalsToEnd } = await import('./ptyManager')

it('waits for a killed terminal to report its end before O-BROS may quit', async () => {
  const owner = { isDestroyed: () => true } as unknown as WebContents
  await createTerminal(owner, { id: 'pane-1', cwd: null, accounts: [], startCommand: null, startsAgent: false } as unknown as Parameters<typeof createTerminal>[1])
  killAllTerminals()

  let hasEnded = false
  const waiting = waitForTerminalsToEnd().then(() => {
    hasEnded = true
  })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(hasEnded).toBe(false)

  pty.exitListeners.forEach((listener) => listener({ exitCode: 0 }))
  await waiting
  expect(hasEnded).toBe(true)
})
