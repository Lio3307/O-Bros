import { addNewlyInstalledFoldersToPath } from './systemPath'
import { spawn, type IPty } from '@lydell/node-pty'
import type { WebContents } from 'electron'
import { delay } from '../../shared/delay'
import { homedir } from 'node:os'
import { isFolder } from './fileSystem'
import { IpcChannel, type PtyCreateRequest } from '../../shared/ipc'
import { buildAccountEnvironment } from './accountEnvironment'
import {
  forgetTerminal,
  noteTerminalExited,
  noteTerminalInput,
  noteTerminalOutput,
  noteTerminalStarted
} from './terminalFacts'
import { attachRunPane, isRunMember, type RunProcess } from './wot/memberRuns'
import { endProcessTreesNow } from './processTree'
import { createSafeResize } from './safeResize'
import { withWotEnvironment } from './wot/wotEnvironment'
import { identityEnvironment } from '../../shared/commitIdentity'
import { runOnceArguments, shellKindOf } from '../../shared/shellCommand'
import { cleanTerminalEnvironment } from '../../shared/terminalEnvironment'
import { isTeamMemberPaneId } from '../../shared/teamMemberName'
import { formatDuration } from '../../shared/time'
import { recordActivity } from './activity/activityLog'
import { customProviderEnvironment } from './customProviders/providerKeys'

const OUTPUT_FLUSH_DELAY_MS = 8
const INITIAL_COLUMNS = 80
const INITIAL_ROWS = 24
const ENDING_LIMIT_MS = 10_000

const runningTerminals = new Map<string, Pick<IPty, 'pid' | 'write' | 'resize' | 'kill'>>()
const typedBeforeStart = new Map<string, string>()
const terminalExits = new Set<Promise<void>>()
let isShuttingDown = false

function defaultShell(): string {
  if (process.platform === 'win32') {
    return 'powershell.exe'
  }
  return process.env.SHELL ?? '/bin/bash'
}

function runsAgentDirectly(request: PtyCreateRequest): boolean {
  return isTeamMemberPaneId(request.id) && request.startCommand !== null
}

function shellArguments(request: PtyCreateRequest): string[] {
  return runsAgentDirectly(request) && request.startCommand !== null
    ? runOnceArguments(request.startCommand, shellKindOf(process.platform))
    : []
}

function inheritedEnvironment(): Record<string, string> {
  const entries = Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined)
  return cleanTerminalEnvironment(Object.fromEntries(entries))
}

function agentCommandOf(request: PtyCreateRequest): string | null {
  return request.startsAgent === true && request.startCommand !== null ? request.startCommand : null
}

function recordAgentSession(request: PtyCreateRequest, agentCommand: string, text: string, durationMs: number | null): void {
  if (!isTeamMemberPaneId(request.id)) {
    void recordActivity({ kind: 'session', agentCommand, folder: request.cwd, text, detail: null, outcome: null, durationMs })
  }
}

function createBatchedSender(send: (chunk: string) => void) {
  let pendingOutput = ''
  let flushTimer: NodeJS.Timeout | null = null

  function flush(): void {
    if (flushTimer !== null) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    if (pendingOutput.length > 0) {
      send(pendingOutput)
      pendingOutput = ''
    }
  }

  function push(chunk: string): void {
    pendingOutput += chunk
    if (flushTimer === null) {
      flushTimer = setTimeout(flush, OUTPUT_FLUSH_DELAY_MS)
    }
  }

  return { push, flush }
}

export async function createTerminal(owner: WebContents, request: PtyCreateRequest): Promise<void> {
  typedBeforeStart.set(request.id, '')
  try {
    await startTerminal(owner, request)
    writeToTerminal(request.id, typedBeforeStart.get(request.id) ?? '')
  } finally {
    typedBeforeStart.delete(request.id)
  }
}

async function startTerminal(owner: WebContents, request: PtyCreateRequest): Promise<void> {
  if (request.cwd !== null && !(await isFolder(request.cwd))) {
    throw new Error(`The folder is not available: ${request.cwd}`)
  }
  const [providerVariables] = await Promise.all([request.startsAgent ? customProviderEnvironment(request.provider) : {}, addNewlyInstalledFoldersToPath()])
  if (isShuttingDown) {
    return
  }
  runningTerminals.get(request.id)?.kill()

  const environment = withWotEnvironment(
    {
      ...inheritedEnvironment(),
      ...buildAccountEnvironment(request.accounts),
      ...(request.startsAgent === true ? identityEnvironment(request.commitIdentity ?? null) : {}),
      ...providerVariables
    },
    request.id
  )

  function sendToWindow(channel: string, payload: unknown): void {
    if (!owner.isDestroyed()) {
      owner.send(channel, payload)
    }
  }

  function showOutput(chunk: string): void {
    sendToWindow(IpcChannel.ptyData, { id: request.id, chunk })
  }

  if (isRunMember(request.id)) {
    noteTerminalStarted(request.id, request.cwd, agentCommandOf(request))
    attachRunPane(request.id, {
      shell: defaultShell(),
      environment,
      show: showOutput,
      track: (running: RunProcess) => runningTerminals.set(request.id, running),
      untrack: () => runningTerminals.delete(request.id)
    })
    return
  }

  const terminal = spawn(defaultShell(), shellArguments(request), {
    name: 'xterm-256color',
    cols: INITIAL_COLUMNS,
    rows: INITIAL_ROWS,
    cwd: request.cwd ?? homedir(),
    env: environment
  })
  terminal.resize = createSafeResize(terminal)
  const exit = new Promise<void>((resolve) => terminal.onExit(() => resolve()))
  terminalExits.add(exit)
  void exit.then(() => terminalExits.delete(exit))
  runningTerminals.set(request.id, terminal)
  const agentCommand = agentCommandOf(request)
  const startedAt = Date.now()
  noteTerminalStarted(request.id, request.cwd, agentCommand)
  if (agentCommand !== null) {
    recordAgentSession(request, agentCommand, 'started', null)
  }

  const output = createBatchedSender(showOutput)
  terminal.onData((chunk) => {
    if (runningTerminals.get(request.id) === terminal) {
      noteTerminalOutput(request.id, chunk)
    }
    output.push(chunk)
  })
  terminal.onExit(({ exitCode }) => {
    output.flush()
    if (agentCommand !== null) {
      const durationMs = Date.now() - startedAt
      recordAgentSession(request, agentCommand, `closed after ${formatDuration(durationMs)}`, durationMs)
    }
    if (runningTerminals.get(request.id) === terminal) {
      noteTerminalExited(request.id)
      runningTerminals.delete(request.id)
    }
    sendToWindow(IpcChannel.ptyExit, { id: request.id, exitCode })
  })

  if (request.startCommand !== null && !runsAgentDirectly(request)) {
    terminal.write(`${request.startCommand}\r`)
  }
}

export function terminalPidOf(id: string): number | null {
  return runningTerminals.get(id)?.pid ?? null
}

export function listRunningTerminals(): { id: string; pid: number }[] {
  return Array.from(runningTerminals, ([id, terminal]) => ({ id, pid: terminal.pid }))
}

export function writeToTerminal(id: string, data: string): void {
  const terminal = runningTerminals.get(id)
  const typedEarlier = typedBeforeStart.get(id)
  if (terminal !== undefined && data !== '') {
    noteTerminalInput(id)
    terminal.write(data)
  } else if (terminal === undefined && typedEarlier !== undefined) {
    typedBeforeStart.set(id, typedEarlier + data)
  }
}

export function resizeTerminal(id: string, columns: number, rows: number): void {
  runningTerminals.get(id)?.resize(columns, rows)
}

export function killTerminal(id: string): void {
  runningTerminals.get(id)?.kill()
  runningTerminals.delete(id)
  forgetTerminal(id)
}

export function stopStartingTerminals(): void {
  isShuttingDown = true
}

export function killAllTerminals(): void {
  endProcessTreesNow(Array.from(runningTerminals.values(), (terminal) => terminal.pid))
  runningTerminals.forEach((terminal) => terminal.kill())
  runningTerminals.clear()
}

export async function waitForTerminalsToEnd(): Promise<void> {
  await Promise.race([Promise.all(terminalExits), delay(ENDING_LIMIT_MS)])
}
