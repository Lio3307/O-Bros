import { describe, expect, it, vi } from 'vitest'

vi.mock('./logging/logFile', () => ({ writeLog: vi.fn() }))

const { createSafeResize } = await import('./safeResize')

function fakeTerminal(resize: (columns: number, rows: number) => void) {
  const listeners = new Set<(chunk: string) => void>()
  return {
    resize,
    onData: (listener: (chunk: string) => void) => {
      listeners.add(listener)
      return { dispose: () => listeners.delete(listener) }
    },
    print: () => [...listeners].forEach((listener) => listener('text'))
  }
}

const nextTurn = () => new Promise((resolve) => setImmediate(resolve))

describe('createSafeResize', () => {
  it('keeps only the latest size until the terminal prints something', async () => {
    const resize = vi.fn()
    const terminal = fakeTerminal(resize)
    const safeResize = createSafeResize(terminal, true)

    safeResize(90, 20)
    safeResize(120, 40)
    expect(resize).not.toHaveBeenCalled()

    terminal.print()
    await nextTurn()
    expect(resize.mock.calls).toEqual([[120, 40]])

    safeResize(80, 24)
    expect(resize).toHaveBeenLastCalledWith(80, 24)
  })

  it('never throws when the terminal has already exited', async () => {
    const resize = vi.fn(() => {
      throw new Error('Cannot resize a pty that has already exited')
    })
    const terminal = fakeTerminal(resize)
    const safeResize = createSafeResize(terminal, true)
    safeResize(120, 40)
    terminal.print()
    await nextTurn()

    expect(() => safeResize(80, 24)).not.toThrow()
    expect(resize).toHaveBeenCalledTimes(2)
  })

  it('resizes at once where the terminal does not need to print first', () => {
    const resize = vi.fn()
    createSafeResize(fakeTerminal(resize), false)(100, 30)
    expect(resize).toHaveBeenCalledWith(100, 30)
  })
})
