import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watchForFreezes, type FreezeWatch } from './freezeWatch'

const onFreeze = vi.fn()
let watch: FreezeWatch

function stopFor(milliseconds: number): void {
  vi.setSystemTime(Date.now() + milliseconds)
  vi.advanceTimersByTime(500)
}

beforeEach(() => {
  vi.useFakeTimers()
  onFreeze.mockClear()
  watch = watchForFreezes(onFreeze)
})

afterEach(() => {
  watch.stop()
  vi.useRealTimers()
})

it('reports how long everything stood still', () => {
  stopFor(3000)
  expect(onFreeze).toHaveBeenCalledExactlyOnceWith(3000)
})

it('stays quiet when all is well, after short hiccups and after the computer slept', () => {
  vi.advanceTimersByTime(10_000)
  stopFor(700)
  stopFor(10 * 60_000)
  expect(onFreeze).not.toHaveBeenCalled()
})

it('does not count a pause it was told to forget', () => {
  vi.setSystemTime(Date.now() + 5000)
  watch.forgetPause()
  vi.advanceTimersByTime(500)
  expect(onFreeze).not.toHaveBeenCalled()
})
