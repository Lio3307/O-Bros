import { shortDetail } from '../../../shared/activity'
import type { WotRendererRequest } from '../../../shared/types'
import { recordActivity } from '../activity/activityLog'
import { askInterface } from './rendererBridge'

const CONFIRM_TIMEOUT_MS = 110_000
const NO_ANSWER_REASON = 'The user did not answer in time.'

interface PermissionAnswer {
  allowed: boolean
  reason: string
}

interface AgentAttempt {
  agentCommand: string | null
  folder: string
  text: string
  command: string
  isAllowed: boolean
}

export async function askPermission<Answer extends PermissionAnswer>(request: WotRendererRequest, whenUnanswered: Omit<Answer, 'allowed' | 'reason'>): Promise<Answer> {
  try {
    return await askInterface<Answer>(request, CONFIRM_TIMEOUT_MS)
  } catch {
    return { ...whenUnanswered, allowed: false, reason: NO_ANSWER_REASON } as Answer
  }
}

export function refusalReasonOf(answer: PermissionAnswer): string {
  return answer.reason || 'The user said no.'
}

export function recordAgentAttempt({ agentCommand, folder, text, command, isAllowed }: AgentAttempt): void {
  void recordActivity({ kind: 'git', agentCommand, folder, text, detail: shortDetail(command), outcome: isAllowed ? 'allowed' : 'denied', durationMs: null }).catch(() => undefined)
}
