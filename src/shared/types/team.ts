import type { CommitIdentity } from '../commitIdentity'

export type TeamMemberState = 'starting' | 'working' | 'idle' | 'waiting' | 'exited'

export interface TeamMember {
  id: string
  name: string
  agentName: string
  command: string
  cwd: string | null
  summonedByPaneId: string
  task: string
  createdAt: number
  state: TeamMemberState
  mode: 'run' | 'screen'
  access: 'read' | 'edit' | null
  model: string | null
}

export type WotSkillStatus = 'missing' | 'installed' | 'outdated'

export interface WotSkillTarget {
  id: string
  title: string
  readBy: string[]
  iconCommand: string
  skillPath: string
  status: WotSkillStatus
  installedVersion: string | null
  availableVersion: string
}

export interface AgentGitAnswer {
  allowed: boolean
  reason: string
  identity: CommitIdentity | null
  keepCoAuthors: boolean
}

export interface AgentGitRequest {
  kind: 'confirmGit'
  paneId: string
  action: string
  command: string
  cwd: string
  fromAgent: boolean
  isGuarded: boolean
  createsCommit: boolean
  warnings: string[]
}

export interface AgentHostAnswer {
  allowed: boolean
  reason: string
  keepCredits: boolean
}

export interface AgentHostRequest {
  kind: 'confirmHost'
  paneId: string
  action: string
  command: string
  cwd: string
}

export type WotRendererRequest =
  | { kind: 'listLaunchers' }
  | { kind: 'readScreen'; memberId: string; lines: number }
  | AgentGitRequest
  | AgentHostRequest

export interface WotRendererEnvelope {
  requestId: string
  request: WotRendererRequest
}
