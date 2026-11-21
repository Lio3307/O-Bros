import type { HistoryAgent } from '../historyAgents'
import type { AccountRef, ProviderId } from './accounts'
import type { DriveSpace } from './storage'

export type { HistoryAgent } from '../historyAgents'

export interface SessionAbilities {
  resumeCommand: string | null
  canDelete: boolean
  canContinue: boolean
}

export interface SessionSummary {
  filePath: string
  sessionId: string
  provider: HistoryAgent
  account: AccountRef | null
  title: string
  projectPath: string | null
  lastActiveAt: number
  sizeBytes: number
  teamMemberName: string | null
  abilities: SessionAbilities
}

export interface SessionPage {
  sessions: SessionSummary[]
  total: number
  totalBytes: number
}

export const FIRST_LISTED_SESSIONS = 50

export interface TeamChatsReport {
  sessionCount: number
  totalBytes: number
}

export interface SessionSearchHit extends SessionSummary {
  snippet: string
}

export interface SessionAgeBucket {
  days: number | null
  sessionCount: number
  totalBytes: number
}

export interface SessionStorageReport {
  provider: ProviderId
  sessionCount: number
  totalBytes: number
  oldestAt: number | null
  buckets: SessionAgeBucket[]
}

export interface RemoveOlderSessionsRequest {
  provider: ProviderId
  days: number | null
  permanently: boolean
}

export interface RemoveSessionsResult {
  removedCount: number
  freedBytes: number
  failedCount: number
  failureReason: string | null
}

export interface SessionMessage {
  role: 'user' | 'assistant'
  text: string
}

export interface AgentHistorySummary {
  agent: string
  folderName: string
  conversationCount: number
  totalBytes: number
}

export interface UniversalHistoryReport {
  folder: string
  isDefaultFolder: boolean
  agents: AgentHistorySummary[]
  conversationCount: number
  totalBytes: number
  keepDays: number | null
  lastSavedAt: number | null
  isSaving: boolean
  drive: DriveSpace | null
}

export interface ContinueRequest {
  sessionFilePath: string
  agentCommand: string
}

export interface ContinuePlan {
  cwd: string
  command: string
  handoffText: string
  hiddenCount: number
  threadId: string
}

export interface ThreadPartSummary {
  agentName: string
  sessionId: string | null
  startedAt: number
}

export interface ThreadSummary {
  id: string
  title: string
  parts: ThreadPartSummary[]
}

export interface LastConversation {
  sessionId: string
  title: string
  lastActiveAt: number
}

export interface TypeResult {
  isSent: boolean
  message: string
}
