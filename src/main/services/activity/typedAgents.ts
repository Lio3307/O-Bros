import { programOf } from '../../../shared/agentLaunchers'
import { bareProgram } from '../../../shared/agentSessions'
import type { ExpectedAgent } from '../../../shared/ipc'
import { formatDuration } from '../../../shared/time'
import { listRunningTerminals } from '../ptyManager'
import { collectProcessTree, readProcessTable, type ProcessEntry } from '../resources/processTable'
import { terminalFactsOf } from '../terminalFacts'
import { loadAgentCatalog } from '../wot/agentCatalog'
import { agentProgramOf } from '../wot/agentCaller'
import { recordActivity } from './activityLog'
import { forgetPanesExcept, hasPaneAgent, notePaneAgent } from './paneAgents'

export interface TypedAgent {
  program: string
  since: number
  cwd: string | null
}

const SCAN_EVERY_MS = 20_000
const FRESH_ENOUGH_MS = 10_000
const SCAN_AFTER_KEY_MS = 3000
const KEYS_THAT_MAY_START_OR_STOP_AN_AGENT = ['\r', '\u0003', '\u0004']

const LAUNCH_GRACE_MS = 10_000

const typedAgents = new Map<string, TypedAgent>()
const programsByPane = new Map<string, string[]>()
let lastScanAt = 0
let scanning: Promise<void> | null = null
let keyScanTimer: NodeJS.Timeout | null = null
let wasKeyPressedWhileWaiting = false

function recordSession(agent: TypedAgent, text: string, durationMs: number | null): void {
  void recordActivity({ kind: 'session', agentCommand: agent.program, folder: agent.cwd, text, detail: null, outcome: null, durationMs })
}

function finish(paneId: string, agent: TypedAgent, now: number): void {
  typedAgents.delete(paneId)
  recordSession(agent, `closed after ${formatDuration(now - agent.since)}`, now - agent.since)
}

function launchedAgentTerminals(): { id: string; pid: number; agentCommand: string }[] {
  return listRunningTerminals().flatMap(({ id, pid }) => {
    const agentCommand = terminalFactsOf(id)?.agentCommand ?? null
    return agentCommand === null ? [] : [{ id, pid, agentCommand }]
  })
}

function programsInTree(table: ProcessEntry[], pid: number, programs: string[]): string[] {
  const found = collectProcessTree(table, pid)
    .filter((entry) => entry.pid !== pid)
    .map((entry) => agentProgramOf(entry, programs))
    .filter((program) => program !== null)
  return [...new Set(found)]
}

function noteProgramsInPanes(table: ProcessEntry[], programs: string[]): void {
  programsByPane.clear()
  for (const { id, pid } of listRunningTerminals()) {
    programsByPane.set(id, programsInTree(table, pid, programs))
  }
}

export function otherAgentsInPane(paneId: string, mainCommand: string): string[] {
  const mainProgram = programOf(mainCommand).toLowerCase()
  return (programsByPane.get(paneId) ?? []).filter((program) => program.toLowerCase() !== mainProgram)
}

function panesRunningTheirLaunchedAgent(table: ProcessEntry[]): Set<string> {
  const paneIds = new Set<string>()
  for (const { id, pid, agentCommand } of launchedAgentTerminals()) {
    const program = programOf(agentCommand).toLowerCase()
    const isRunning = collectProcessTree(table, pid).some((entry) => entry.pid !== pid && agentProgramOf(entry, [program]) !== null)
    const hasHadTimeToStart = Date.now() - (terminalFactsOf(id)?.startedAt ?? Date.now()) > LAUNCH_GRACE_MS
    if (isRunning || !hasHadTimeToStart) {
      notePaneAgent(id, agentCommand)
      paneIds.add(id)
    }
  }
  return paneIds
}

async function scan(): Promise<void> {
  const now = Date.now()
  if (listRunningTerminals().length === 0 && typedAgents.size === 0) {
    return
  }
  const [table, catalog] = await Promise.all([readProcessTable(), loadAgentCatalog()])
  const launchedIds = panesRunningTheirLaunchedAgent(table)
  const terminals = listRunningTerminals().filter(({ id }) => !launchedIds.has(id))
  const runningIds = new Set(terminals.map(({ id }) => id))
  forgetPanesExcept(new Set(listRunningTerminals().map(({ id }) => id)))
  noteProgramsInPanes(table, catalog.programs)
  for (const [paneId, agent] of typedAgents) {
    if (!runningIds.has(paneId)) {
      finish(paneId, agent, now)
    }
  }
  for (const { id, pid } of terminals) {
    const children = collectProcessTree(table, pid).filter((entry) => entry.pid !== pid)
    const program = children.map((entry) => agentProgramOf(entry, catalog.programs)).find((found) => found !== null) ?? null
    const known = typedAgents.get(id)
    if (known !== undefined && known.program !== program) {
      finish(id, known, now)
    }
    const wasLaunchedWithAgent = (terminalFactsOf(id)?.agentCommand ?? null) !== null
    if (program === null && (wasLaunchedWithAgent || hasPaneAgent(id))) {
      notePaneAgent(id, null)
    }
    if (program !== null && typedAgents.get(id) === undefined) {
      const agent = { program, since: now, cwd: terminalFactsOf(id)?.cwd ?? null }
      typedAgents.set(id, agent)
      notePaneAgent(id, program)
      recordSession(agent, 'started', null)
    }
  }
}

export function scanTypedAgents(): Promise<void> {
  scanning ??= scan()
    .catch(() => undefined)
    .finally(() => {
      lastScanAt = Date.now()
      scanning = null
    })
  return scanning
}

export async function panesStillRunningAgents(panes: ExpectedAgent[]): Promise<string[]> {
  await scanning
  await scan()
  const table = await readProcessTable()
  const pidByPane = new Map(listRunningTerminals().map(({ id, pid }) => [id, pid]))
  return panes
    .filter(({ id, agentCommand }) => {
      const pid = pidByPane.get(id)
      return hasPaneAgent(id) || (pid !== undefined && programsInTree(table, pid, [bareProgram(agentCommand)]).length > 0)
    })
    .map(({ id }) => id)
}

export async function freshTypedAgents(): Promise<Map<string, TypedAgent>> {
  if (Date.now() - lastScanAt > FRESH_ENOUGH_MS) {
    await scanTypedAgents()
  }
  return typedAgents
}

export function noteAgentSeen(paneId: string, program: string): void {
  const facts = terminalFactsOf(paneId)
  if (facts === undefined || facts.agentCommand !== null || facts.hasExited || typedAgents.has(paneId)) {
    return
  }
  const agent = { program, since: Date.now(), cwd: facts.cwd }
  typedAgents.set(paneId, agent)
  notePaneAgent(paneId, program)
  recordSession(agent, 'started', null)
}

function scanAfterKey(): void {
  const delay = Math.max(SCAN_AFTER_KEY_MS, lastScanAt + FRESH_ENOUGH_MS - Date.now())
  keyScanTimer = setTimeout(() => {
    keyScanTimer = null
    void scanTypedAgents().then(() => {
      if (wasKeyPressedWhileWaiting && keyScanTimer === null) {
        wasKeyPressedWhileWaiting = false
        scanAfterKey()
      }
    })
  }, delay)
}

export function noteTerminalInputForAgents(data: string): void {
  if (!KEYS_THAT_MAY_START_OR_STOP_AN_AGENT.some((key) => data.includes(key))) {
    return
  }
  if (keyScanTimer === null) {
    scanAfterKey()
  } else {
    wasKeyPressedWhileWaiting = true
  }
}

export function startTypedAgentWatch(): void {
  setInterval(() => {
    if (typedAgents.size > 0) {
      void scanTypedAgents()
    }
  }, SCAN_EVERY_MS)
}
