import { errorMessageOf } from '../../shared/errorText'
import type { IPty } from '@lydell/node-pty'
import { writeLog } from './logging/logFile'

type ResizableTerminal = Pick<IPty, 'onData' | 'resize'>

interface Size {
  columns: number
  rows: number
}

export function createSafeResize(terminal: ResizableTerminal, waitsForOutput = process.platform === 'win32'): IPty['resize'] {
  const resizeNow = terminal.resize.bind(terminal)
  let isReady = !waitsForOutput
  let waiting: Size | null = null

  function apply({ columns, rows }: Size): void {
    try {
      resizeNow(columns, rows)
    } catch (error) {
      writeLog('warning', `A terminal could not be resized: ${errorMessageOf(error)}`)
    }
  }

  if (waitsForOutput) {
    const firstOutput = terminal.onData(() => {
      firstOutput.dispose()
      setImmediate(() => {
        isReady = true
        if (waiting !== null) {
          apply(waiting)
          waiting = null
        }
      })
    })
  }

  return (columns, rows) => {
    if (isReady) {
      apply({ columns, rows })
    } else {
      waiting = { columns, rows }
    }
  }
}
