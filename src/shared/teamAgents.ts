import { hasPathSeparator } from './paths'
import { normalizedText } from './textMatch'
import type { AcpAgent } from './acpRegistry'
import { programOf, shortAgentName, type AgentLauncher } from './agentLaunchers'

export interface TeamAgentOption {
  name: string
  command: string
  isInstalled: boolean
}

export type TeamAgentMatch =
  | { kind: 'found'; agent: TeamAgentOption }
  | { kind: 'not-installed'; agent: TeamAgentOption }
  | { kind: 'unknown' }

interface CatalogEntry {
  name: string
  commands: string[]
}

function isInstalled(command: string, installedCommands: string[]): boolean {
  const program = programOf(command)
  return hasPathSeparator(program) || installedCommands.includes(program.toLowerCase())
}

function catalogOf(registryAgents: AcpAgent[]): CatalogEntry[] {
  return registryAgents.filter((agent) => agent.commands.length > 0)
}

export function listTeamAgents(
  launchers: AgentLauncher[],
  registryAgents: AcpAgent[],
  installedCommands: string[]
): TeamAgentOption[] {
  const options: TeamAgentOption[] = launchers
    .filter((launcher) => launcher.name.trim() !== '' && launcher.command.trim() !== '')
    .map((launcher) => ({
      name: launcher.name.trim(),
      command: launcher.command.trim(),
      isInstalled: isInstalled(launcher.command, installedCommands)
    }))
  const coveredPrograms = new Set(options.map((option) => normalizedText(programOf(option.command))))

  for (const entry of catalogOf(registryAgents)) {
    if (entry.commands.some((command) => coveredPrograms.has(normalizedText(command)))) {
      continue
    }
    const installedCommand = entry.commands.find((command) => installedCommands.includes(normalizedText(command)))
    options.push({
      name: entry.name,
      command: installedCommand ?? entry.commands[0],
      isInstalled: installedCommand !== undefined
    })
    entry.commands.forEach((command) => coveredPrograms.add(normalizedText(command)))
  }
  return options
}

function namesOf(option: TeamAgentOption): string[] {
  return [normalizedText(option.name), normalizedText(shortAgentName(option.name)), normalizedText(programOf(option.command))]
}

export function findTeamAgent(query: string, options: TeamAgentOption[]): TeamAgentMatch {
  const wanted = normalizedText(query)
  const matches = options.filter((option) => namesOf(option).includes(wanted))
  const installed = matches.find((option) => option.isInstalled)
  if (installed !== undefined) {
    return { kind: 'found', agent: installed }
  }
  return matches.length > 0 ? { kind: 'not-installed', agent: matches[0] } : { kind: 'unknown' }
}
