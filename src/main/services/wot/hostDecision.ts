import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  bodyFilePaths,
  guardedHostAction,
  mayCarryAgentCredits,
  withoutAgentCredits,
  type HostTool
} from '../../../shared/hostGuard'
import type { AgentHostAnswer } from '../../../shared/types'
import { noteAgentSeen } from '../activity/typedAgents'
import { loadAgentCatalog } from './agentCatalog'
import { findAgentCaller } from './agentCaller'
import { askPermission, recordAgentAttempt, refusalReasonOf } from './agentPermission'

const MAX_BODY_FILE_BYTES = 256 * 1024
const MAX_SHOWN_COMMAND_LENGTH = 600

export interface HostCall {
  paneId: string
  tool: HostTool
  toolArguments: string[]
  cwd: string
  guardPid: number | null
}

export interface HostDecision {
  allowed: boolean
  action: string
  reason: string
  arguments: string[]
}

function shownCommand(command: string): string {
  return command.length <= MAX_SHOWN_COMMAND_LENGTH ? command : `${command.slice(0, MAX_SHOWN_COMMAND_LENGTH - 1)}…`
}

async function readBodyFile(cwd: string, path: string): Promise<string | null> {
  const fullPath = resolve(cwd, path)
  const info = await stat(fullPath).catch(() => null)
  if (info === null || !info.isFile() || info.size > MAX_BODY_FILE_BYTES) {
    return null
  }
  return readFile(fullPath, 'utf8').catch(() => null)
}

async function readBodyFiles(call: HostCall): Promise<Map<string, string>> {
  const texts = new Map<string, string>()
  for (const path of bodyFilePaths(call.toolArguments)) {
    const text = await readBodyFile(call.cwd, path)
    if (text !== null) {
      texts.set(path, text)
    }
  }
  return texts
}

export async function decideHost(call: HostCall): Promise<HostDecision> {
  const action = guardedHostAction(call.tool, call.toolArguments)
  if (action === null) {
    return { allowed: true, action: call.tool, reason: '', arguments: call.toolArguments }
  }
  const allowAsIs: HostDecision = { allowed: true, action, reason: '', arguments: call.toolArguments }

  const catalog = await loadAgentCatalog()
  const caller = await findAgentCaller(call.paneId, call.guardPid, catalog)
  if (caller === null) {
    return allowAsIs
  }
  if (caller.command !== null) {
    noteAgentSeen(call.paneId, caller.command)
  }
  const command = [call.tool, ...call.toolArguments].join(' ')
  const answer = await askPermission<AgentHostAnswer>({ kind: 'confirmHost', paneId: call.paneId, action, command: shownCommand(command), cwd: call.cwd }, { keepCredits: false })
  recordAgentAttempt({ agentCommand: caller.command, folder: call.cwd, text: `tried to run ${action}`, command, isAllowed: answer.allowed })
  if (!answer.allowed) {
    return { ...allowAsIs, allowed: false, reason: refusalReasonOf(answer) }
  }
  if (answer.keepCredits || !mayCarryAgentCredits(call.toolArguments)) {
    return allowAsIs
  }
  return { ...allowAsIs, arguments: withoutAgentCredits(call.toolArguments, catalog.hints, await readBodyFiles(call)) }
}
