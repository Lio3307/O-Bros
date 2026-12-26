import { basename } from 'node:path'
import {
  findTeamSessionId,
  isSessionFileOf,
  MAX_TEAM_SESSION_RECORDS,
  readTeamSessionRecords,
  type TeamSessionRecord
} from '../../../shared/teamSessions'
import type { RemoveSessionsResult } from '../../../shared/types'
import { IS_PATH_CASE_INSENSITIVE } from '../fileSystem'
import { createSavedList } from '../savedList'
import { readSessionCandidates, realFolderOf } from '../sessions/sessionCandidates'
import { removeSessions } from '../sessions/sessionRemoval'
import { listSourceFiles, readSessionSources, type SourceFile } from '../sessions/sessionSources'
import { TRANSCRIPT_EXTENSION } from '../sessions/transcriptFormat'

export interface TeamSessionFile {
  record: TeamSessionRecord
  sessionId: string
  filePath: string
  sizeBytes: number
}

const RESOLVE_WINDOW_MS = 24 * 60 * 60 * 1000

const savedRecords = createSavedList('team-sessions.json', readTeamSessionRecords, (records) => records.slice(-MAX_TEAM_SESSION_RECORDS))

export function rememberTeamSession(record: TeamSessionRecord): Promise<void> {
  return savedRecords.change((records) => [...records, record])
}

export function noteTeamSessionId(memberId: string, sessionId: string): Promise<void> {
  return savedRecords.change((records) => records.map((record) => (record.memberId === memberId ? { ...record, sessionId } : record)))
}

function baseNameOf(file: SourceFile): string {
  return basename(file.filePath, TRANSCRIPT_EXTENSION)
}

async function resolvePendingRecords(files: SourceFile[], records: TeamSessionRecord[]): Promise<void> {
  const now = Date.now()
  const pending = records.filter(
    (record) => record.sessionId === null && record.taskStart !== '' && now - record.startedAt < RESOLVE_WINDOW_MS
  )
  if (pending.length === 0) {
    return
  }
  const candidates = await readSessionCandidates(files, Math.min(...pending.map((record) => record.startedAt)))
  const claimedIds = new Set(records.flatMap((record) => (record.sessionId === null ? [] : [record.sessionId])))
  let hasResolved = false
  for (const record of pending) {
    const sessionId = findTeamSessionId({ ...record, cwd: await realFolderOf(record.cwd) }, candidates, claimedIds, IS_PATH_CASE_INSENSITIVE)
    if (sessionId !== null) {
      record.sessionId = sessionId
      claimedIds.add(sessionId)
      hasResolved = true
    }
  }
  if (hasResolved) {
    savedRecords.save()
  }
}

export async function listTeamSessionFiles(): Promise<TeamSessionFile[]> {
  const records = await savedRecords.load()
  const files = await listSourceFiles(await readSessionSources())
  await resolvePendingRecords(files, records)
  return records.flatMap((record) => {
    const sessionId = record.sessionId
    const file = sessionId === null ? undefined : files.find((candidate) => isSessionFileOf(baseNameOf(candidate), sessionId))
    return sessionId === null || file === undefined ? [] : [{ record, sessionId, filePath: file.filePath, sizeBytes: file.sizeBytes }]
  })
}

export async function teamMemberNamesBySessionId(): Promise<Map<string, string>> {
  const files = await listTeamSessionFiles()
  return new Map(files.map(({ sessionId, record }) => [sessionId, record.memberName]))
}

export async function removeTeamSessionFiles(memberId: string | null, permanently: boolean): Promise<RemoveSessionsResult> {
  const files = (await listTeamSessionFiles()).filter((file) => memberId === null || file.record.memberId === memberId)
  return removeSessions(
    files.map((file) => file.filePath),
    permanently
  )
}
