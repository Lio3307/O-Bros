import { IpcChannel } from '../../../shared/ipc'
import { autoStopReason, isFinishedState } from '../../../shared/teamPolicy'
import type { TeamMember } from '../../../shared/types'
import { terminalFactsOf } from '../terminalFacts'
import { isRunMember } from './memberRuns'
import { sendToInterface } from './rendererBridge'
import { currentStateOf, finishedSinceById, members, publish, removeMember, teamPolicy, updateState } from './teamMembers'

const STATE_CHECK_MS = 1000

let stateTimer: NodeJS.Timeout | null = null

function isTerminalOpen(paneId: string): boolean {
  const facts = terminalFactsOf(paneId)
  return facts !== undefined && !facts.hasExited
}

function noteFinishedTime(member: TeamMember, now: number): void {
  if (!isFinishedState(member.state)) {
    finishedSinceById.delete(member.id)
  } else if (!finishedSinceById.has(member.id)) {
    finishedSinceById.set(member.id, now)
  }
}

function stopForReason(member: TeamMember, reason: string): void {
  removeMember(member.id, reason)
  sendToInterface(IpcChannel.wotNotice, `Stopped team member "${member.name}" to free memory: ${reason}.`)
}

function stopWatchingWhenEmpty(): boolean {
  if (members.size > 0 || stateTimer === null) {
    return false
  }
  clearInterval(stateTimer)
  stateTimer = null
  return true
}

function refreshStates(): void {
  if (stopWatchingWhenEmpty()) {
    return
  }
  const now = Date.now()
  let hasChanged = false
  const toStop: { member: TeamMember; reason: string }[] = []
  for (const member of members.values()) {
    const state = currentStateOf(member)
    if (updateState(member, state)) {
      hasChanged = true
    }
    noteFinishedTime(member, now)
    const check = {
      state,
      finishedSince: isRunMember(member.id) ? null : (finishedSinceById.get(member.id) ?? null),
      isSummonerOpen: isTerminalOpen(member.summonedByPaneId),
      now
    }
    const reason = autoStopReason(check, teamPolicy())
    if (reason !== null) {
      toStop.push({ member, reason })
    }
  }
  toStop.forEach(({ member, reason }) => stopForReason(member, reason))
  if (hasChanged && toStop.length === 0) {
    publish()
  }
}

export function watchMemberStates(): void {
  stateTimer ??= setInterval(refreshStates, STATE_CHECK_MS)
}
