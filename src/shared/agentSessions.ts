import { programOf } from './agentLaunchers'
import { isRecord } from './isRecord'
import { quotePathForShell } from './shellQuote'
import type { HistoryAgent } from './types'

export interface AgentSessionRule {
  program: string
  startWithId: string[] | null
  resume: string[] | null
  continueLast: string[] | null
  transcripts: HistoryAgent | null
}

const ID_PLACEHOLDER = '{id}'
const PROGRAM_ENDINGS = ['.cmd', '.exe', '.bat', '.ps1']
const READABLE_FORMATS: HistoryAgent[] = ['claude', 'codex', 'opencode']

function argumentsOf(value: unknown): string[] | null {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim() !== '') ? value : null
}

function formatOf(value: unknown): HistoryAgent | null {
  return READABLE_FORMATS.find((format) => format === value) ?? null
}

export function parseAgentSessionRules(value: unknown): AgentSessionRule[] {
  if (!isRecord(value) || !isRecord(value.agents)) {
    return []
  }
  return Object.entries(value.agents).flatMap(([program, rule]) =>
    isRecord(rule)
      ? [
          {
            program: program.toLowerCase(),
            startWithId: argumentsOf(rule.startWithId),
            resume: argumentsOf(rule.resume),
            continueLast: argumentsOf(rule.continueLast),
            transcripts: formatOf(rule.transcripts)
          }
        ]
      : []
  )
}

function bareProgram(command: string): string {
  const program = programOf(command).toLowerCase()
  const name = program.slice(Math.max(program.lastIndexOf('/'), program.lastIndexOf('\\')) + 1)
  const ending = PROGRAM_ENDINGS.find((candidate) => name.endsWith(candidate))
  return ending === undefined ? name : name.slice(0, -ending.length)
}

export function sessionRuleFor(command: string, rules: AgentSessionRule[]): AgentSessionRule | null {
  const program = bareProgram(command)
  return rules.find((rule) => rule.program === program) ?? null
}

export function commandWith(command: string, args: string[], id: string | null = null): string {
  const filled = args.map((arg) => (arg === ID_PLACEHOLDER && id !== null ? quotePathForShell(id) : arg))
  return [command.trim(), ...filled].join(' ')
}
