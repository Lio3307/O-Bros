import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RunningTask } from '../../shared/types'

let finishCheck: (tasks: RunningTask[]) => void = () => undefined
const listRunningTasks = vi.fn(
  () =>
    new Promise<RunningTask[]>((resolve) => {
      finishCheck = resolve
    })
)
const confirmClose = vi.fn(() => Promise.resolve())

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
vi.stubGlobal('window', { api: { app: { listRunningTasks, confirmClose } } })

const { useCloseRequestStore } = await import('./closeRequestStore')
const store = () => useCloseRequestStore.getState()

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  store().cancel()
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('closing the app', () => {
  it('closes without showing anything when the check is quick and nothing is running', async () => {
    const closing = store().begin()
    vi.advanceTimersByTime(900)
    finishCheck([])
    await closing
    vi.advanceTimersByTime(5000)

    expect(confirmClose).toHaveBeenCalledOnce()
    expect(store().pending).toBeNull()
  })

  it('shows a slow check, and runs only one however often X is pressed', async () => {
    const closing = store().begin()
    await store().begin()
    vi.advanceTimersByTime(1000)
    expect(store().pending).toEqual({ tasks: null, unsavedFileTitles: [] })
    expect(listRunningTasks).toHaveBeenCalledOnce()

    const task = { paneId: 'pane-1', program: 'codex', helpers: [] }
    finishCheck([task])
    await closing
    expect(store().pending?.tasks).toEqual([task])
    expect(confirmClose).not.toHaveBeenCalled()
  })

  it('never closes after Cancel, even when the old check finishes during a new one', async () => {
    const cancelled = store().begin()
    const finishCancelled = finishCheck
    vi.advanceTimersByTime(1000)
    store().cancel()

    const next = store().begin()
    finishCancelled([])
    await cancelled
    expect(confirmClose).not.toHaveBeenCalled()
    expect(store().pending).toBeNull()

    finishCheck([])
    await next
    expect(confirmClose).toHaveBeenCalledOnce()
  })
})
