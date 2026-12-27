import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const powerShell = vi.hoisted(() => ({ finishReads: [] as ((output: string) => void)[] }))

vi.mock('./warmPowerShell', () => ({
  runInWarmPowerShell: () => new Promise<string>((resolve) => powerShell.finishReads.push(resolve))
}))

const { readProcessTable, readProcessTableNow } = await import('./processTable')

const realPlatform = process.platform

function outputWith(pid: number): string {
  return JSON.stringify([{ ProcessId: pid, ParentProcessId: 0, Name: 'node.exe' }])
}

beforeEach(() => {
  vi.useFakeTimers()
  Object.defineProperty(process, 'platform', { value: 'win32' })
})

afterEach(() => {
  vi.useRealTimers()
  Object.defineProperty(process, 'platform', { value: realPlatform })
})

it('shares slow reads instead of piling them up, and still gives a caller that needs the current list a new one', async () => {
  const slow = readProcessTable()
  await vi.advanceTimersByTimeAsync(5000)
  const joined = readProcessTable()
  expect(powerShell.finishReads).toHaveLength(1)

  const current = [readProcessTableNow(), readProcessTableNow(), readProcessTable()]
  await vi.advanceTimersByTimeAsync(5000)
  expect(powerShell.finishReads).toHaveLength(1)

  powerShell.finishReads[0]?.(outputWith(1))
  expect((await slow)[0]?.pid).toBe(1)
  expect((await joined)[0]?.pid).toBe(1)
  await vi.advanceTimersByTimeAsync(0)
  expect(powerShell.finishReads).toHaveLength(2)

  powerShell.finishReads[1]?.(outputWith(2))
  expect((await Promise.all(current)).map((table) => table[0]?.pid)).toEqual([2, 2, 2])
})
