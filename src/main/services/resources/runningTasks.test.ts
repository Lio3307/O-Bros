import { describe, expect, it, vi } from 'vitest'

vi.mock('../ptyManager', () => ({
  listRunningTerminals: () => [{ id: 'pane-1', pid: 100 }],
  killAllTerminals: () => undefined
}))

vi.mock('./processTable', () => ({
  readProcessTableNow: () => Promise.reject(new Error('PowerShell was closed.')),
  collectProcessTree: () => []
}))

const { readRunningTasks } = await import('./runningTasks')

describe('readRunningTasks', () => {
  it('counts every open terminal as running when the process list cannot be read', async () => {
    expect(await readRunningTasks()).toEqual([{ paneId: 'pane-1', program: null, helpers: [] }])
  })
})
