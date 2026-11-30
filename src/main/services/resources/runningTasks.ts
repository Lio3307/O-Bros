import type { RunningTask } from '../../../shared/types'
import { killAllTerminals, listRunningTerminals } from '../ptyManager'
import { describeRunningPrograms, listBackgroundProcesses } from './backgroundProcesses'
import { collectProcessTree, readProcessTableNow } from './processTable'

const ENDING_TERMINALS_ENDS_THEIR_CHILDREN = process.platform === 'win32'

export async function readRunningTasks(): Promise<RunningTask[]> {
  const terminals = listRunningTerminals()
  if (terminals.length === 0) {
    return []
  }

  const table = await readProcessTableNow().catch(() => null)
  if (table === null) {
    return terminals.map(({ id }) => ({ paneId: id, program: null, helpers: [] }))
  }
  const tasks: RunningTask[] = []
  for (const { id, pid } of terminals) {
    const background = listBackgroundProcesses(collectProcessTree(table, pid), pid)
    if (background.length > 0) {
      tasks.push({ paneId: id, ...describeRunningPrograms(background, pid) })
    }
  }
  return tasks
}

function stopProcess(pid: number): void {
  try {
    process.kill(pid)
  } catch {
    return
  }
}

async function stopBackgroundProcesses(terminals: { pid: number }[]): Promise<void> {
  if (terminals.length === 0 || ENDING_TERMINALS_ENDS_THEIR_CHILDREN) {
    return
  }
  const table = await readProcessTableNow()
  for (const { pid } of terminals) {
    listBackgroundProcesses(collectProcessTree(table, pid), pid).forEach((entry) => stopProcess(entry.pid))
  }
}

export async function stopAllRunningTasks(): Promise<void> {
  await stopBackgroundProcesses(listRunningTerminals()).catch(() => undefined)
  killAllTerminals()
}
