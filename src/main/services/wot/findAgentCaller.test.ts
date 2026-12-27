import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProcessEntry } from '../resources/processTable'

const tables = vi.hoisted(() => ({ reused: [] as ProcessEntry[], current: [] as ProcessEntry[], isUnreadable: false }))

vi.mock('../resources/processTable', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../resources/processTable')>()),
  readProcessTable: () => Promise.resolve(tables.reused),
  readProcessTableNow: () => (tables.isUnreadable ? Promise.reject(new Error('too slow')) : Promise.resolve(tables.current))
}))
vi.mock('../ptyManager', () => ({ terminalPidOf: () => 10 }))
vi.mock('../terminalFacts', () => ({ terminalFactsOf: () => undefined }))
vi.mock('./teamMembers', () => ({ isTeamMember: () => false }))

const { findAgentCaller } = await import('./agentCaller')

const CATALOG = { programs: ['claude'], hints: [] } as unknown as Parameters<typeof findAgentCaller>[2]

function entry(pid: number, parentPid: number, name: string): ProcessEntry {
  return { pid, parentPid, name, commandLine: name, workingSetBytes: 0, privateBytes: 0, cpuTimeMs: null, cpuPercent: null, startedAt: null }
}

const SHELL = entry(10, 1, 'powershell.exe')

describe('findAgentCaller', () => {
  beforeEach(() => {
    tables.reused = [SHELL]
    tables.current = [SHELL]
    tables.isUnreadable = false
  })

  it('treats the caller as an agent when the process list cannot be read', async () => {
    tables.isUnreadable = true
    expect(await findAgentCaller('pane-1', 40, CATALOG)).toEqual({ command: null })
  })

  it('finds an agent that started after the reused process list was read', async () => {
    tables.current = [SHELL, entry(20, 10, 'claude.exe'), entry(40, 20, 'electron.exe')]
    expect(await findAgentCaller('pane-1', 40, CATALOG)).toEqual({ command: 'claude' })
  })

  it('lets the user run git themselves', async () => {
    tables.current = [SHELL, entry(40, 10, 'electron.exe')]
    expect(await findAgentCaller('pane-1', 40, CATALOG)).toBeNull()
  })

  it('treats the caller as an agent when its process is not in the list', async () => {
    expect(await findAgentCaller('pane-1', 40, CATALOG)).toEqual({ command: null })
  })
})
