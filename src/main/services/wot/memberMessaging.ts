import type { TeamMember } from '../../../shared/types'
import { terminalFactsOf } from '../terminalFacts'
import { typeAndSubmit, waitUntil } from '../terminalTyping'
import { READY_TIMEOUT_MS } from './memberSpawn'
import { hasRunTask, isRunMember, readRun, runReportOf, sendToRun, type RunReport } from './memberRuns'
import { isReadyForInput, isSettled } from './memberState'
import { askInterface } from './rendererBridge'
import {
  assertTextLength,
  currentStateOf,
  deliveries,
  findMember,
  isDelivering,
  listMembers,
  members,
  publish,
  queuedSendCounts,
  unreportedIds,
  updateState
} from './teamMembers'
import { WotError } from './wotError'

const DEFAULT_WAIT_SECONDS = 100
const MAX_WAIT_SECONDS = 280
const DEFAULT_READ_LINES = 80
const MAX_READ_LINES = 400

export interface SendOutcome {
  member: TeamMember
  isQueued: boolean
}

export interface WaitOutcome {
  report: RunReport | null
  member: TeamMember
  timedOut: boolean
  waitedSeconds: number
}

export interface AnyWaitOutcome {
  report: RunReport | null
  member: TeamMember | null
  nothingNew: boolean
  timedOut: boolean
  waitedSeconds: number
  members: TeamMember[]
}

function clamp(value: number | undefined, fallback: number, maximum: number): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return fallback
  }
  return Math.min(Math.round(value), maximum)
}

function secondsSince(startedAt: number): number {
  return Math.round((Date.now() - startedAt) / 1000)
}

function isReadyOrGone(memberId: string): boolean {
  const facts = terminalFactsOf(memberId)
  return !members.has(memberId) || facts === undefined || facts.hasExited || isReadyForInput(facts, Date.now())
}

function countDownQueuedSend(memberId: string): void {
  const count = (queuedSendCounts.get(memberId) ?? 1) - 1
  if (count <= 0) {
    queuedSendCounts.delete(memberId)
  } else {
    queuedSendCounts.set(memberId, count)
  }
}

function queueSend(member: TeamMember, text: string): void {
  queuedSendCounts.set(member.id, (queuedSendCounts.get(member.id) ?? 0) + 1)
  const previous = deliveries.get(member.id) ?? Promise.resolve()
  const next = previous
    .then(async () => {
      await waitUntil(() => isReadyOrGone(member.id), READY_TIMEOUT_MS)
      const facts = terminalFactsOf(member.id)
      if (members.has(member.id) && facts !== undefined && !facts.hasExited) {
        await typeAndSubmit(member.id, text)
      }
    })
    .catch(() => undefined)
    .finally(() => countDownQueuedSend(member.id))
  deliveries.set(member.id, next)
}

export async function sendToMember(nameOrId: string, text: string): Promise<SendOutcome> {
  const member = findMember(nameOrId)
  assertTextLength(text)
  if (text.trim() === '') {
    throw new WotError('bad-request', 'There is no text to send.')
  }
  if (isRunMember(member.id)) {
    const isQueued = sendToRun(member.id, member.name, text)
    member.task = member.task === '' ? text : member.task
    updateState(member, currentStateOf(member))
    publish()
    return { member, isQueued }
  }
  const facts = terminalFactsOf(member.id)
  const notRunning = new WotError('failed', `"${member.name}" is not running anymore. Stop it with "wot stop ${member.name}".`)
  if (facts?.hasExited === true) {
    throw notRunning
  }
  if (isDelivering(member.id)) {
    queueSend(member, text)
    return { member, isQueued: true }
  }
  if (facts === undefined) {
    throw notRunning
  }
  await typeAndSubmit(member.id, text)
  return { member, isQueued: false }
}

export async function readMemberScreen(nameOrId: string, lines: number | undefined): Promise<string> {
  const member = findMember(nameOrId)
  if (isSettled(member.state)) {
    unreportedIds.delete(member.id)
  }
  const lineCount = clamp(lines, DEFAULT_READ_LINES, MAX_READ_LINES)
  if (isRunMember(member.id)) {
    return readRun(member.id, lineCount)
  }
  return askInterface<string>({ kind: 'readScreen', memberId: member.id, lines: lineCount })
}

function assertHasTask(member: TeamMember): void {
  if (isRunMember(member.id) && !hasRunTask(member.id)) {
    throw new WotError('bad-request', `"${member.name}" has no task yet, so there is nothing to wait for. Send one with "wot send ${member.name} --file <path>".`)
  }
}

export async function waitForMember(nameOrId: string, timeoutSeconds: number | undefined): Promise<WaitOutcome> {
  const member = findMember(nameOrId)
  assertHasTask(member)
  const startedAt = Date.now()
  const timeoutMs = clamp(timeoutSeconds, DEFAULT_WAIT_SECONDS, MAX_WAIT_SECONDS) * 1000
  const isDone = await waitUntil(() => !members.has(member.id) || isSettled(currentStateOf(member)), timeoutMs)
  if (updateState(member, currentStateOf(member))) {
    publish()
  }
  if (isDone) {
    unreportedIds.delete(member.id)
  }
  return { member, report: runReportOf(member.id), timedOut: !isDone, waitedSeconds: secondsSince(startedAt) }
}

function membersSummonedBy(callerPaneId: string): TeamMember[] {
  const own = listMembers().filter((member) => member.summonedByPaneId === callerPaneId)
  const hasChanged = own.map((member) => updateState(member, currentStateOf(member))).some((changed) => changed)
  if (hasChanged) {
    publish()
  }
  return own
}

function newlySettledMember(callerPaneId: string): TeamMember | undefined {
  return membersSummonedBy(callerPaneId).find((member) => unreportedIds.has(member.id) && isSettled(member.state))
}

export async function waitForAnyMember(callerPaneId: string, timeoutSeconds: number | undefined): Promise<AnyWaitOutcome> {
  const own = membersSummonedBy(callerPaneId)
  if (own.length === 0) {
    throw new WotError('not-found', 'You have no team members right now. Summon one with "wot spawn" first.')
  }
  if (own.every((member) => isRunMember(member.id) && !hasRunTask(member.id))) {
    throw new WotError('bad-request', 'None of your team members has a task yet, so there is nothing to wait for. Send them one with "wot send <name> --file <path>".')
  }
  const startedAt = Date.now()
  const isNothingNew = newlySettledMember(callerPaneId) === undefined && own.every((member) => isSettled(member.state))
  if (isNothingNew) {
    return { member: null, report: null, nothingNew: true, timedOut: false, waitedSeconds: 0, members: own }
  }
  const timeoutMs = clamp(timeoutSeconds, DEFAULT_WAIT_SECONDS, MAX_WAIT_SECONDS) * 1000
  await waitUntil(() => newlySettledMember(callerPaneId) !== undefined, timeoutMs)
  const member = newlySettledMember(callerPaneId) ?? null
  if (member !== null) {
    unreportedIds.delete(member.id)
  }
  return {
    member,
    report: member === null ? null : runReportOf(member.id),
    nothingNew: false,
    timedOut: member === null,
    waitedSeconds: secondsSince(startedAt),
    members: membersSummonedBy(callerPaneId)
  }
}
