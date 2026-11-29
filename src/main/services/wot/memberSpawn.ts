import { errorMessageOf } from '../../../shared/errorText'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { providerOfCommand, type AgentLauncher } from '../../../shared/agentLaunchers'
import { withoutSharedServer } from '../../../shared/codexStandalone'
import { headlessAgentOf, type MemberAccess } from '../../../shared/headlessAgents'
import { comparablePath, isDriveRoot, resolvePath } from '../../../shared/paths'
import { commandWithSessionId } from '../../../shared/sessionCommand'
import { commandWithArguments, shellKindOf } from '../../../shared/shellCommand'
import { findTeamAgent, listTeamAgents, type TeamAgentOption } from '../../../shared/teamAgents'
import { TEAM_MEMBER_ID_PREFIX, teamMemberName } from '../../../shared/teamMemberName'
import { taskStartOf } from '../../../shared/teamSessions'
import type { TeamMember } from '../../../shared/types'
import { assertInsideProjectRoots } from '../../pathGuard'
import { loadAcpRegistry } from '../agents/acpRegistryClient'
import { listPathCommands } from '../agents/agentDetector'
import { IS_PATH_CASE_INSENSITIVE, isFolder } from '../fileSystem'
import { terminalFactsOf } from '../terminalFacts'
import { typeAndSubmit, waitUntil } from '../terminalTyping'
import { readAgentHelp } from './codexHelp'
import { createRun, sendToRun } from './memberRuns'
import { isReadyForInput } from './memberState'
import { askInterface } from './rendererBridge'
import {
  assertTextLength,
  deliveries,
  goneReasons,
  isTeamMember,
  listMembers,
  listOwnMembers,
  members,
  noteMemberModel,
  publish,
  recordTeamChange,
  removeMember,
  startingIds,
  updateState
} from './teamMembers'
import { noteTeamSessionId, rememberTeamSession } from './teamSessions'
import { watchMemberStates } from './teamStateWatch'
import { WotError } from './wotError'

const MAX_MEMBERS = 6
const TERMINAL_START_TIMEOUT_MS = 15_000
export const READY_TIMEOUT_MS = 45_000
const EXIT_SCREEN_LINES = 15
const NO_TERMINAL_REASON = 'the O-BROS window did not open its terminal. Is the window open?'

const NO_PROJECT_MESSAGE =
  'Team members only work inside a project folder, and this terminal runs in the home folder. Tell the user: open a project folder in O-BROS (the folder button in Projects), then start me from a terminal in that folder.'

export interface SpawnRequest {
  callerPaneId: string
  agent: string
  name: string
  task: string
  agentArgs: string[]
  cwd: string
  access: MemberAccess
  isInteractive: boolean
}

export interface SpawnOutcome {
  member: TeamMember
  taskQueued: boolean
  warnings: string[]
}

function projectFolderOf(callerPaneId: string): string {
  const cwd = terminalFactsOf(callerPaneId)?.cwd ?? null
  const isHome =
    cwd !== null && comparablePath(cwd, IS_PATH_CASE_INSENSITIVE) === comparablePath(homedir(), IS_PATH_CASE_INSENSITIVE)
  if (cwd === null || isHome) {
    throw new WotError('not-allowed', NO_PROJECT_MESSAGE)
  }
  return cwd
}

async function memberFolderOf(callerPaneId: string, requestedFolder: string): Promise<string> {
  const callerFolder = projectFolderOf(callerPaneId)
  if (requestedFolder.trim() === '') {
    return callerFolder
  }
  const folder = resolvePath(callerFolder, requestedFolder.trim())
  try {
    await assertInsideProjectRoots(folder)
  } catch {
    throw new WotError('not-allowed', `"${folder}" is outside the user's project folders. Pick a folder inside the project for --cwd.`)
  }
  if (!(await isFolder(folder))) {
    throw new WotError('bad-request', `"${folder}" is not a folder. Pass an existing folder to --cwd.`)
  }
  return folder
}

function folderWarnings(folder: string): string[] {
  if (!isDriveRoot(folder)) {
    return []
  }
  return [
    `The member works in "${folder}", the top of a drive. Some agents cannot run commands or write files there: Codex's Windows sandbox fails to start in a drive root. If the member reports that its shell or file writes fail, stop it and summon it again with --cwd <a folder inside ${folder}>.`
  ]
}

export async function availableAgents(): Promise<TeamAgentOption[]> {
  const [launchers, installedCommands, registryAgents] = await Promise.all([
    askInterface<AgentLauncher[]>({ kind: 'listLaunchers' }),
    listPathCommands(),
    loadAcpRegistry()
  ])
  return listTeamAgents(launchers, registryAgents, installedCommands)
}

function installedNames(options: TeamAgentOption[]): string {
  const names = options.filter((option) => option.isInstalled).map((option) => option.name)
  return names.length === 0 ? 'none' : names.join(', ')
}

async function chooseAgent(query: string): Promise<TeamAgentOption> {
  const options = await availableAgents()
  const match = findTeamAgent(query, options)
  if (match.kind === 'unknown') {
    throw new WotError(
      'unknown-agent',
      `"${query}" is not an agent O-BROS knows. Installed agents you can summon: ${installedNames(options)}.`
    )
  }
  if (match.kind === 'not-installed') {
    throw new WotError(
      'not-installed',
      `${match.agent.name} ("${match.agent.command}") is not installed on this computer. Installed agents you can summon: ${installedNames(options)}.`
    )
  }
  return match.agent
}

function assertRoomFor(callerPaneId: string): void {
  if (isTeamMember(callerPaneId)) {
    throw new WotError('not-allowed', 'A team member cannot summon more agents. Only the agent the user talks to can.')
  }
  if (members.size < MAX_MEMBERS) {
    return
  }
  const ownCount = listOwnMembers(callerPaneId).length
  const advice =
    ownCount === 0
      ? 'All of them belong to other terminals. Tell the user, and wait until some of them are stopped.'
      : `${ownCount} of them are yours. Stop one you do not need with "wot stop <name>" first.`
  throw new WotError('limit', `The team is full (${MAX_MEMBERS} members in O-BROS). ${advice}`)
}

async function lastScreenOf(member: TeamMember): Promise<string> {
  try {
    return await askInterface<string>({ kind: 'readScreen', memberId: member.id, lines: EXIT_SCREEN_LINES })
  } catch {
    return '(the screen could not be read)'
  }
}

async function noteExitedAtStart(member: TeamMember): Promise<void> {
  const screen = await lastScreenOf(member)
  goneReasons.set(
    member.name,
    `it exited right after it started, so its task was not sent. Its last output:\n${screen}\nFix the cause (for example pass agent options after --) and summon it again.`
  )
  updateState(member, 'exited')
  publish()
}

function waitForTerminal(member: TeamMember): Promise<boolean> {
  return waitUntil(() => terminalFactsOf(member.id) !== undefined, TERMINAL_START_TIMEOUT_MS)
}

async function removeIfPaneNeverOpens(member: TeamMember): Promise<void> {
  const hasOpened = await waitForTerminal(member)
  if (!hasOpened && members.has(member.id)) {
    removeMember(member.id, NO_TERMINAL_REASON)
  }
}

async function deliverFirstTask(member: TeamMember, task: string): Promise<void> {
  try {
    const hasStarted = await waitForTerminal(member)
    if (!members.has(member.id)) {
      return
    }
    if (!hasStarted) {
      removeMember(member.id, NO_TERMINAL_REASON)
      return
    }
    await waitUntil(() => {
      const facts = terminalFactsOf(member.id)
      return facts === undefined || facts.hasExited || isReadyForInput(facts, Date.now())
    }, READY_TIMEOUT_MS)
    if (!members.has(member.id)) {
      return
    }
    if (terminalFactsOf(member.id)?.hasExited ?? true) {
      await noteExitedAtStart(member)
      return
    }
    if (task.trim() !== '') {
      await typeAndSubmit(member.id, task)
    }
  } catch (error) {
    if (members.has(member.id)) {
      removeMember(member.id, `its task could not be typed in: ${errorMessageOf(error)}`)
    }
  } finally {
    startingIds.delete(member.id)
  }
}

export async function spawnMember(request: SpawnRequest): Promise<SpawnOutcome> {
  assertRoomFor(request.callerPaneId)
  assertTextLength(request.task)
  const cwd = await memberFolderOf(request.callerPaneId, request.cwd)
  const agent = await chooseAgent(request.agent)
  const takenNames = listMembers().map((member) => member.name)
  const provider = providerOfCommand(agent.command)
  const headless = request.isInteractive ? null : headlessAgentOf(agent.command)
  const sessionId = provider === 'claude' ? randomUUID() : null
  const agentArgs =
    headless === null && provider === 'codex' ? withoutSharedServer(request.agentArgs, await readAgentHelp(agent.command)) : request.agentArgs
  const warnings = folderWarnings(cwd)
  const startCommand = headless === null ? commandWithSessionId(agent.command, sessionId) : agent.command

  const member: TeamMember = {
    id: `${TEAM_MEMBER_ID_PREFIX}${randomUUID()}`,
    name: teamMemberName(request.name, agent.name, takenNames),
    agentName: agent.name,
    command: commandWithArguments(startCommand, agentArgs, shellKindOf(process.platform)),
    cwd,
    summonedByPaneId: request.callerPaneId,
    task: request.task,
    createdAt: Date.now(),
    state: 'starting',
    mode: headless === null ? 'screen' : 'run',
    access: headless === null ? null : request.access,
    model: null
  }
  members.set(member.id, member)
  if (headless === null) {
    startingIds.add(member.id)
  } else {
    createRun(member.id, {
      agentName: agent.name,
      agent: headless,
      command: agent.command,
      agentArgs,
      access: request.access,
      cwd,
      sessionId: headless.choosesOwnSessionId ? sessionId : null,
      onSessionId: (found) => void noteTeamSessionId(member.id, found),
      onModel: (model) => noteMemberModel(member.id, model)
    })
  }
  goneReasons.delete(member.name)
  recordTeamChange(member, `joined the team as "${member.name}"`, null)
  if (provider !== null) {
    void rememberTeamSession({
      memberId: member.id,
      memberName: member.name,
      agentName: agent.name,
      provider,
      sessionId,
      cwd,
      startedAt: member.createdAt,
      taskStart: taskStartOf(request.task)
    })
  }
  watchMemberStates()
  publish()

  if (headless === null) {
    deliveries.set(member.id, deliverFirstTask(member, request.task))
  } else {
    void removeIfPaneNeverOpens(member)
    if (request.task.trim() !== '') {
      sendToRun(member.id, member.name, request.task)
    }
  }
  return { member, taskQueued: request.task.trim() !== '', warnings }
}
