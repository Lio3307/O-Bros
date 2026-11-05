import { accountToRef } from '../../../shared/accounts'
import type { SessionMessage, SessionPage, SessionSummary } from '../../../shared/types'
import { forgetHeadersExcept, readHeaderOf } from './headerCache'
import { listOpenCodeSessions, openCodeIdOf, openCodeKeyOf, readOpenCodeMessages, type OpenCodeSession } from './openCodeSessions'
import { findSourceOf, listSourceFiles, readSessionSources, type SourceFile } from './sessionSources'

const HEADERS_READ_AT_ONCE = 50

type ListedSession = { lastActiveAt: number; file: SourceFile } | { lastActiveAt: number; openCode: OpenCodeSession }

export async function summarizeSessionFile(file: SourceFile): Promise<SessionSummary> {
  const header = await readHeaderOf(file, file.source.format.readHeader)
  return {
    filePath: file.filePath,
    sessionId: header.sessionId,
    provider: file.source.format.provider,
    account: accountToRef(file.source.account),
    title: header.title,
    projectPath: header.projectPath,
    lastActiveAt: file.modifiedAt,
    sizeBytes: file.sizeBytes,
    teamMemberName: null
  }
}

export function summarizeOpenCodeSession(session: OpenCodeSession): SessionSummary {
  return {
    filePath: openCodeKeyOf(session.id),
    sessionId: session.id,
    provider: 'opencode',
    account: null,
    title: session.title,
    projectPath: session.directory,
    lastActiveAt: session.updatedAt,
    sizeBytes: session.sizeBytes,
    teamMemberName: null
  }
}

function summarize(listed: ListedSession): Promise<SessionSummary> {
  return 'file' in listed ? summarizeSessionFile(listed.file) : Promise.resolve(summarizeOpenCodeSession(listed.openCode))
}

async function summarizeAFewAtATime(listed: ListedSession[]): Promise<SessionSummary[]> {
  const summaries: SessionSummary[] = []
  for (let start = 0; start < listed.length; start += HEADERS_READ_AT_ONCE) {
    summaries.push(...(await Promise.all(listed.slice(start, start + HEADERS_READ_AT_ONCE).map(summarize))))
  }
  return summaries
}

export async function listSessions(limit: number): Promise<SessionPage> {
  const [files, openCodeSessions] = await Promise.all([listSourceFiles(await readSessionSources()), listOpenCodeSessions()])
  forgetHeadersExcept(files)
  const listed: ListedSession[] = [
    ...files.map((file) => ({ lastActiveAt: file.modifiedAt, file })),
    ...openCodeSessions.map((openCode) => ({ lastActiveAt: openCode.updatedAt, openCode }))
  ]
  const newest = listed.sort((first, second) => second.lastActiveAt - first.lastActiveAt).slice(0, limit)
  return {
    sessions: await summarizeAFewAtATime(newest),
    total: listed.length,
    totalBytes: files.reduce((sum, file) => sum + file.sizeBytes, 0) + openCodeSessions.reduce((sum, session) => sum + session.sizeBytes, 0)
  }
}

export async function readSession(filePath: string): Promise<SessionMessage[]> {
  const openCodeId = openCodeIdOf(filePath)
  if (openCodeId !== null) {
    return readOpenCodeMessages(openCodeId)
  }
  const source = findSourceOf(await readSessionSources(), filePath)
  return source.format.readMessages(filePath)
}
