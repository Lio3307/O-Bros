const RESET = '\u001b[0m'
const BOLD = '\u001b[1m'
const DIM = '\u001b[2m'
const CYAN = '\u001b[36m'
const GREEN = '\u001b[32m'
const YELLOW = '\u001b[33m'
const RED = '\u001b[31m'

const MAX_COMMAND_CHARS = 160
const MAX_LEAD_LINES = 12
const CONTINUATION = '\n  '
const DOUBLE_BACKSLASH = '\\\\'
const SHELL_PROGRAMS = ['powershell.exe', 'powershell', 'pwsh.exe', 'pwsh', 'cmd.exe', 'cmd', 'bash', 'bash.exe', 'sh', 'zsh']
const SHELL_FLAGS = ['-Command', '-command', '-c', '-lc', '/c', '/C']

function indented(text: string): string {
  return text.trim().split('\n').join(CONTINUATION)
}

function withoutOuterQuotes(text: string): string {
  const trimmed = text.trim()
  return trimmed.length > 1 && trimmed.startsWith('"') && trimmed.endsWith('"') ? trimmed.slice(1, -1) : trimmed
}

function programAndRest(command: string): [string, string] {
  if (command.startsWith('"')) {
    const closingAt = command.indexOf('"', 1)
    return closingAt === -1 ? [command, ''] : [command.slice(1, closingAt), command.slice(closingAt + 1)]
  }
  const spaceAt = command.indexOf(' ')
  return spaceAt === -1 ? [command, ''] : [command.slice(0, spaceAt), command.slice(spaceAt)]
}

function programName(path: string): string {
  return path.split('\\').join('/').split('/').pop()?.toLowerCase() ?? ''
}

export function shortCommand(label: string): string {
  const command = label.split(DOUBLE_BACKSLASH).join('\\').trim()
  const [program, rest] = programAndRest(command)
  const restWords = rest.trim()
  const flag = SHELL_FLAGS.find((candidate) => restWords.startsWith(`${candidate} `))
  const inner = SHELL_PROGRAMS.includes(programName(program)) && flag !== undefined ? withoutOuterQuotes(restWords.slice(flag.length)) : command
  const oneLine = inner.split('\n').join(' ')
  return oneLine.length > MAX_COMMAND_CHARS ? `${oneLine.slice(0, MAX_COMMAND_CHARS - 1)}…` : oneLine
}

export function introLines(agentName: string, accessText: string): string {
  return `${BOLD}${agentName}${RESET}${DIM} · ${accessText}${RESET}\n${DIM}One task at a time. Typing is off here; Ctrl+C stops the current task.${RESET}`
}

export function modelLine(model: string): string {
  return `${DIM}Model ${RESET}${model}`
}

export function leadMessage(text: string): string {
  const lines = text.trim().split('\n')
  const shown = lines.slice(0, MAX_LEAD_LINES).join('\n')
  const hiddenCount = lines.length - MAX_LEAD_LINES
  const more = hiddenCount > 0 ? `${CONTINUATION}${DIM}… ${hiddenCount} more lines${RESET}` : ''
  return `\n${BOLD}${CYAN}❯ ${RESET}${BOLD}${indented(shown)}${RESET}${more}`
}

export function reply(text: string): string {
  return `${BOLD}●${RESET} ${indented(text)}`
}

export function activity(label: string): string {
  return `${DIM}  ↳ ${shortCommand(label)}${RESET}`
}

export function note(text: string): string {
  return `${DIM}${text}${RESET}`
}

export function problem(text: string): string {
  return `${YELLOW}! ${indented(text)}${RESET}`
}

export function finished(failure: string | null): string {
  return failure === null ? `${GREEN}✓ Finished${RESET}` : `${RED}✗ Could not finish: ${indented(failure)}${RESET}`
}
