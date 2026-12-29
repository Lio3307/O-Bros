import { freemem, totalmem } from 'node:os'
import { formatBytes } from '../../../shared/format'
import { watchForFreezes } from '../../../shared/freezeWatch'
import { writeLog } from './logFile'

const MICROSECONDS_PER_MILLISECOND = 1000

let lastRequest = 'none'

export function noteRequest(channel: string): void {
  lastRequest = channel
}

function seconds(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1)} s`
}

function usedCpuMs(): number {
  const { user, system } = process.cpuUsage()
  return (user + system) / MICROSECONDS_PER_MILLISECOND
}

function memoryText(): string {
  return `Free memory: ${formatBytes(freemem())} of ${formatBytes(totalmem())}.`
}

export function recordWindowFreeze(stoppedMs: number, sinceReturnMs: number | null): void {
  const returned = sinceReturnMs === null ? '' : ` It began about ${seconds(sinceReturnMs)} after you came back to O-BROS.`
  writeLog('warning', `Freeze: the window stopped for ${seconds(stoppedMs)}.${returned} ${memoryText()} Last request: ${lastRequest}.`)
}

export function startFreezeRecorder(): void {
  let cpuAtLastCheck = usedCpuMs()
  watchForFreezes(
    (stoppedMs) =>
      writeLog(
        'warning',
        `Freeze: the main process stopped for ${seconds(stoppedMs)} and used the processor for ${seconds(usedCpuMs() - cpuAtLastCheck)} of it. ${memoryText()} Last request: ${lastRequest}.`
      ),
    () => {
      cpuAtLastCheck = usedCpuMs()
    }
  )
}
