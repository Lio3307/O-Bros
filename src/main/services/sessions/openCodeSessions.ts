import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, normalize } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setImmediate as nextTurn } from 'node:timers/promises'
import type { SessionMessage } from '../../../shared/types'
import { LIKE_ESCAPE, openCodeMessageOf, openCodeTitleOf } from './openCodeFormat'

const KEY_PREFIX = 'opencode-session:'
const SESSIONS_PER_TURN = 8

export interface OpenCodeSession {
  id: string
  directory: string | null
  title: string
  updatedAt: number
  sizeBytes: number
}

interface SessionRow {
  id: string
  directory: string | null
  title: string | null
  time_updated: number
}

interface SessionDetails {
  updatedAt: number
  sizeBytes: number
  title: string
}

const detailsCache = new Map<string, SessionDetails>()

export function openCodeKeyOf(sessionId: string): string {
  return `${KEY_PREFIX}${sessionId}`
}

export function openCodeIdOf(key: string): string | null {
  return key.startsWith(KEY_PREFIX) ? key.slice(KEY_PREFIX.length) : null
}

function databasePath(): string {
  return join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'opencode', 'opencode.db')
}

async function withDatabase<Result>(read: (database: DatabaseSync) => Promise<Result>, fallback: Result): Promise<Result> {
  const path = databasePath()
  if (!existsSync(path)) {
    return fallback
  }
  let database: DatabaseSync | null = null
  try {
    database = new DatabaseSync(path, { readOnly: true })
    return await read(database)
  } catch {
    return fallback
  } finally {
    database?.close()
  }
}

function readRows(database: DatabaseSync): SessionRow[] {
  return database
    .prepare(
      'select id, directory, title, time_updated from session_v2 where parent_id is null and time_archived is null order by time_updated desc'
    )
    .all() as unknown as SessionRow[]
}

function detailsOf(database: DatabaseSync, row: SessionRow): SessionDetails {
  const cached = detailsCache.get(row.id)
  if (cached !== undefined && cached.updatedAt === row.time_updated) {
    return cached
  }
  const size = database.prepare('select coalesce(sum(length(data)), 0) as bytes from session_message where session_id = ?').get(row.id) as { bytes: number }
  const firstUser = database.prepare("select data from session_message where session_id = ? and type = 'user' order by seq limit 1").get(row.id) as { data: string } | undefined
  const details = { updatedAt: row.time_updated, sizeBytes: size.bytes, title: openCodeTitleOf(row.title, firstUser?.data ?? null) }
  detailsCache.set(row.id, details)
  return details
}

export function listOpenCodeSessions(): Promise<OpenCodeSession[]> {
  return withDatabase(async (database) => {
    const rows = readRows(database)
    const sessions: OpenCodeSession[] = []
    for (const [index, row] of rows.entries()) {
      if (index % SESSIONS_PER_TURN === 0) {
        await nextTurn()
      }
      const details = detailsOf(database, row)
      sessions.push({
        id: row.id,
        directory: row.directory === null || row.directory === '' ? null : normalize(row.directory),
        title: details.title,
        updatedAt: row.time_updated,
        sizeBytes: details.sizeBytes
      })
    }
    return sessions
  }, [])
}

function messagesOf(rows: { type: string; data: string }[]): SessionMessage[] {
  return rows.flatMap((row) => {
    const message = openCodeMessageOf(row.type, row.data)
    return message === null ? [] : [message]
  })
}

export function readOpenCodeMessages(sessionId: string): Promise<SessionMessage[]> {
  return withDatabase(async (database) => {
    const rows = database.prepare("select type, data from session_message where session_id = ? and type in ('user', 'assistant') order by seq").all(sessionId)
    return messagesOf(rows as unknown as { type: string; data: string }[])
  }, [])
}

export function readOpenCodeMatches(sessionIds: string[], likePattern: string, maxSessions: number): Promise<Map<string, SessionMessage[]>> {
  return withDatabase(async (database) => {
    const statement = database.prepare(
      `select type, data from session_message where session_id = ? and type in ('user', 'assistant') and data like ? escape '${LIKE_ESCAPE}' order by seq`
    )
    const found = new Map<string, SessionMessage[]>()
    for (const [index, sessionId] of sessionIds.entries()) {
      if (found.size >= maxSessions) {
        break
      }
      if (index % SESSIONS_PER_TURN === 0) {
        await nextTurn()
      }
      const messages = messagesOf(statement.all(sessionId, likePattern) as unknown as { type: string; data: string }[])
      if (messages.length > 0) {
        found.set(sessionId, messages)
      }
    }
    return found
  }, new Map<string, SessionMessage[]>())
}
