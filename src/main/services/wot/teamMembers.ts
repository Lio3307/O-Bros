import { IpcChannel } from '../../../shared/ipc'
import { DEFAULT_TEAM_POLICY, type TeamPolicy } from '../../../shared/teamPolicy'
import type { TeamMember } from '../../../shared/types'
import { recordActivity } from '../activity/activityLog'
import { killTerminal } from '../ptyManager'
import { terminalFactsOf } from '../terminalFacts'
import { removeRun, runStateOf } from './memberRuns'
import { isSettled, memberStateOf } from './memberState'
import { sendToInterface } from './rendererBridge'
import { removeTeamSessionFiles } from './teamSessions'
import { WotError } from './wotError'

const CHAT_DELETE_DELAY_MS = 3000
const MAX_TEXT_LENGTH = 20_000

export const members = new Map<string, TeamMember>()
export const unreportedIds = new Set<string>()
export const finishedSinceById = new Map<string, number>()
export const startingIds = new Set<string>()
export const goneReasons = new Map<string, string>()
export const deliveries = new Map<string, Promise<void>>()
export const queuedSendCounts = new Map<string, number>()

let policy: TeamPolicy = DEFAULT_TEAM_POLICY

export function setTeamPolicy(next: TeamPolicy): void {
  policy = next
}

export function teamPolicy(): TeamPolicy {
  return policy
}

export function listMembers(): TeamMember[] {
  return [...members.values()].sort((first, second) => first.createdAt - second.createdAt)
}

export function listOwnMembers(callerPaneId: string): TeamMember[] {
  return listMembers().filter((member) => member.summonedByPaneId === callerPaneId)
}

export function isTeamMember(paneId: string): boolean {
  return members.has(paneId)
}

export function publish(): void {
  sendToInterface(IpcChannel.wotMembers, listMembers())
}

export function noteMemberModel(memberId: string, model: string): void {
  const member = members.get(memberId)
  if (member !== undefined && member.model !== model) {
    member.model = model
    publish()
  }
}

export function isDelivering(memberId: string): boolean {
  return startingIds.has(memberId) || (queuedSendCounts.get(memberId) ?? 0) > 0
}

export function currentStateOf(member: TeamMember): TeamMember['state'] {
  const runState = runStateOf(member.id)
  if (runState !== null) {
    return runState
  }
  const facts = terminalFactsOf(member.id)
  if (facts === undefined) {
    return 'starting'
  }
  const state = memberStateOf(facts, Date.now())
  return isDelivering(member.id) && state !== 'exited' ? 'starting' : state
}

export function updateState(member: TeamMember, state: TeamMember['state']): boolean {
  if (state === member.state) {
    return false
  }
  if (isSettled(state) && !isSettled(member.state)) {
    unreportedIds.add(member.id)
  }
  if (!isSettled(state)) {
    unreportedIds.delete(member.id)
  }
  member.state = state
  return true
}

export function recordTeamChange(member: TeamMember, text: string, durationMs: number | null): void {
  void recordActivity({ kind: 'team', agentCommand: member.command, folder: member.cwd, text, detail: null, outcome: null, durationMs })
}

export function assertTextLength(text: string): void {
  if (text.length > MAX_TEXT_LENGTH) {
    throw new WotError('bad-request', `The text is too long (${text.length} characters). The limit is ${MAX_TEXT_LENGTH}.`)
  }
}

function ownNamesText(callerPaneId: string): string {
  const names = listOwnMembers(callerPaneId).map((member) => member.name)
  return names.length === 0 ? 'You have no team members right now.' : `Your team members: ${names.join(', ')}.`
}

export function findMember(nameOrId: string): TeamMember {
  const wanted = nameOrId.trim().toLowerCase()
  const member = [...members.values()].find((candidate) => candidate.id === nameOrId || candidate.name === wanted)
  if (member === undefined) {
    const names = listMembers().map((candidate) => candidate.name)
    const known = names.length === 0 ? 'There are no team members right now.' : `Team members: ${names.join(', ')}.`
    const reason = goneReasons.get(wanted)
    const hint =
      reason === undefined
        ? 'If it finished earlier, O-BROS may have stopped it to free memory; its answer is in its saved conversation.'
        : `It was stopped: ${reason}`
    throw new WotError('not-found', `There is no team member named "${nameOrId}". ${known} ${hint}`)
  }
  return member
}

export function findOwnMember(nameOrId: string, callerPaneId: string): TeamMember {
  const member = findMember(nameOrId)
  if (member.summonedByPaneId !== callerPaneId) {
    throw new WotError(
      'not-allowed',
      `"${member.name}" belongs to another terminal's team, so you cannot use it. Leave it alone. ${ownNamesText(callerPaneId)}`
    )
  }
  return member
}

export function removeMember(memberId: string, reason: string | null = null): void {
  const member = members.get(memberId)
  if (member !== undefined) {
    const text = reason === null ? `left the team ("${member.name}")` : `was stopped ("${member.name}"): ${reason}`
    recordTeamChange(member, text, Date.now() - member.createdAt)
  }
  if (member !== undefined && reason !== null) {
    goneReasons.set(member.name, reason)
  }
  members.delete(memberId)
  unreportedIds.delete(memberId)
  startingIds.delete(memberId)
  deliveries.delete(memberId)
  queuedSendCounts.delete(memberId)
  finishedSinceById.delete(memberId)
  removeRun(memberId)
  killTerminal(memberId)
  publish()
  if (member !== undefined && policy.deleteChatWhenStopped) {
    setTimeout(() => void removeTeamSessionFiles(memberId, false).catch(() => undefined), CHAT_DELETE_DELAY_MS)
  }
}

export function stopMember(nameOrId: string): TeamMember {
  const member = findMember(nameOrId)
  removeMember(member.id)
  return member
}

export function stopAllMembers(): number {
  const ids = [...members.keys()]
  ids.forEach((id) => removeMember(id, 'the user stopped all team members in O-BROS'))
  return ids.length
}

export function closeMemberById(memberId: string): void {
  if (members.has(memberId)) {
    removeMember(memberId, 'the user stopped it in O-BROS')
  }
}
