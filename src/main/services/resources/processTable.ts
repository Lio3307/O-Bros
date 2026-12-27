import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { runInWarmPowerShell } from './warmPowerShell'

const execFileAsync = promisify(execFile)

const MAX_OUTPUT_BYTES = 20 * 1024 * 1024
const HUNDRED_NANOSECONDS_PER_MILLISECOND = 10_000
const BYTES_PER_KILOBYTE = 1024
const UNIX_COLUMN_COUNT = 4
const FIRST_PRINTABLE_CODE = 32
const READ_TIMEOUT_MS = 20_000

export interface ProcessEntry {
  pid: number
  parentPid: number
  workingSetBytes: number
  privateBytes: number
  cpuTimeMs: number | null
  cpuPercent: number | null
  startedAt: number | null
  name: string
  commandLine: string
}

interface WindowsProcessRow {
  ProcessId: number
  ParentProcessId: number
  Name: string | null
  CommandLine: string | null
  WorkingSetSize: number | null
  PrivatePageCount: number | null
  KernelModeTime: number | null
  UserModeTime: number | null
  Started: number | null
}

const WINDOWS_QUERY =
  'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine,WorkingSetSize,PrivatePageCount,KernelModeTime,UserModeTime,@{n="Started";e={if ($_.CreationDate) { [long][math]::Floor($_.CreationDate.ToFileTimeUtc() / 10000) }}} | ConvertTo-Json -Compress'

export function withoutControlCharacters(text: string): string {
  let cleaned = ''
  for (const character of text) {
    cleaned += character.charCodeAt(0) < FIRST_PRINTABLE_CODE ? ' ' : character
  }
  return cleaned
}

async function readWindowsProcessTable(): Promise<ProcessEntry[]> {
  const stdout = await runInWarmPowerShell(WINDOWS_QUERY, READ_TIMEOUT_MS)
  const parsed = JSON.parse(withoutControlCharacters(stdout)) as WindowsProcessRow | WindowsProcessRow[]
  const rows = Array.isArray(parsed) ? parsed : [parsed]

  return rows.map((row) => ({
    pid: row.ProcessId,
    parentPid: row.ParentProcessId,
    workingSetBytes: row.WorkingSetSize ?? 0,
    privateBytes: row.PrivatePageCount ?? 0,
    cpuTimeMs: ((row.KernelModeTime ?? 0) + (row.UserModeTime ?? 0)) / HUNDRED_NANOSECONDS_PER_MILLISECOND,
    cpuPercent: null,
    startedAt: row.Started ?? null,
    name: row.Name ?? '',
    commandLine: row.CommandLine ?? row.Name ?? ''
  }))
}

async function readUnixProcessTable(): Promise<ProcessEntry[]> {
  const { stdout } = await execFileAsync('ps', ['-A', '-o', 'pid=,ppid=,rss=,pcpu=,args='], {
    maxBuffer: MAX_OUTPUT_BYTES,
    timeout: READ_TIMEOUT_MS
  })

  return stdout
    .split('\n')
    .map((line) => line.trim().split(' ').filter((part) => part !== ''))
    .filter((columns) => columns.length >= UNIX_COLUMN_COUNT)
    .map(([pid, parentPid, rssKilobytes, cpuPercent, ...commandParts]) => {
      const bytes = Number(rssKilobytes) * BYTES_PER_KILOBYTE
      return {
        pid: Number(pid),
        parentPid: Number(parentPid),
        workingSetBytes: bytes,
        privateBytes: bytes,
        cpuTimeMs: null,
        cpuPercent: Number(cpuPercent),
        startedAt: null,
        name: commandParts[0] ?? '',
        commandLine: commandParts.join(' ')
      }
    })
}

const TABLE_REUSE_MS = 2000

let latestTable: Promise<ProcessEntry[]> | null = null
let latestTableAt = 0
let waitingRead: Promise<ProcessEntry[]> | null = null
let lastRead: Promise<unknown> = Promise.resolve()

export function readProcessTableNow(): Promise<ProcessEntry[]> {
  if (waitingRead !== null) {
    return waitingRead
  }
  const read = lastRead.then(() => {
    waitingRead = null
    return process.platform === 'win32' ? readWindowsProcessTable() : readUnixProcessTable()
  })
  waitingRead = read
  lastRead = read.catch(() => undefined)
  latestTable = read
  latestTableAt = Number.POSITIVE_INFINITY
  read.then(
    () => {
      if (latestTable === read) {
        latestTableAt = Date.now()
      }
    },
    () => {
      if (latestTable === read) {
        latestTable = null
      }
    }
  )
  return read
}

export function readProcessTable(): Promise<ProcessEntry[]> {
  return latestTable === null || Date.now() - latestTableAt > TABLE_REUSE_MS ? readProcessTableNow() : latestTable
}

export function startedBefore(child: ProcessEntry, parent: ProcessEntry): boolean {
  return child.startedAt !== null && parent.startedAt !== null && child.startedAt < parent.startedAt
}

export function collectProcessTree(table: ProcessEntry[], rootPid: number): ProcessEntry[] {
  const childrenByParent = new Map<number, ProcessEntry[]>()
  for (const entry of table) {
    const siblings = childrenByParent.get(entry.parentPid) ?? []
    siblings.push(entry)
    childrenByParent.set(entry.parentPid, siblings)
  }

  const root = table.find((entry) => entry.pid === rootPid)
  if (root === undefined) {
    return []
  }

  const tree: ProcessEntry[] = []
  const pending = [root]
  while (pending.length > 0) {
    const current = pending.pop() as ProcessEntry
    tree.push(current)
    pending.push(...(childrenByParent.get(current.pid) ?? []).filter((child) => child.pid !== current.pid && !startedBefore(child, current)))
  }
  return tree
}
