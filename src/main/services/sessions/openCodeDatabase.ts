import { existsSync } from 'node:fs'
import { normalize } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setImmediate as nextTurn } from 'node:timers/promises'
import type { SessionMessage } from '../../../shared/types'
import {
  LIKE_ESCAPE,
  openCodeMessageOf,
  openCodePartTextOf,
  openCodeRoleOf,
  openCodeTitleOf,
  openCodeUserTextOf,
  readableOpenCodeMessage
} from './openCodeFormat'

const SESSIONS_PER_TURN = 8

export interface DatabaseSession {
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

interface TableLayout {
  sessionTable: string
  sizeOf: (database: DatabaseSync, sessionId: string) => number
  firstUserTextOf: (database: DatabaseSync, sessionId: string) => string | null
  messagesOf: (database: DatabaseSync, sessionId: string, likePattern: string | null) => SessionMessage[]
}

interface MessageRow {
  type: string
  data: string
}

interface PartRow {
  message_id: string
  message_data: string
  part_data: string
}

const SESSIONS_WITH_MESSAGES: TableLayout = {
  sessionTable: 'session_v2',
  sizeOf: (database, sessionId) =>
    (database.prepare('select coalesce(sum(length(data)), 0) as bytes from session_message where session_id = ?').get(sessionId) as { bytes: number }).bytes,
  firstUserTextOf: (database, sessionId) => {
    const row = database.prepare("select data from session_message where session_id = ? and type = 'user' order by seq limit 1").get(sessionId) as { data: string } | undefined
    return row === undefined ? null : openCodeUserTextOf(row.data)
  },
  messagesOf: (database, sessionId, likePattern) => {
    const filter = likePattern === null ? '' : ` and data like ? escape '${LIKE_ESCAPE}'`
    const statement = database.prepare(`select type, data from session_message where session_id = ? and type in ('user', 'assistant')${filter} order by seq`)
    const rows = (likePattern === null ? statement.all(sessionId) : statement.all(sessionId, likePattern)) as unknown as MessageRow[]
    return rows.flatMap((row) => openCodeMessageOf(row.type, row.data) ?? [])
  }
}

function messagesFromParts(rows: PartRow[]): SessionMessage[] {
  const textByMessage = new Map<string, { role: SessionMessage['role'] | null; texts: string[] }>()
  for (const row of rows) {
    const entry = textByMessage.get(row.message_id) ?? { role: openCodeRoleOf(row.message_data), texts: [] }
    entry.texts.push(openCodePartTextOf(row.part_data))
    textByMessage.set(row.message_id, entry)
  }
  return [...textByMessage.values()].flatMap(({ role, texts }) =>
    role === null ? [] : (readableOpenCodeMessage(role, texts.filter((text) => text !== '').join('\n')) ?? [])
  )
}

const SESSIONS_WITH_PARTS: TableLayout = {
  sessionTable: 'session',
  sizeOf: (database, sessionId) =>
    (
      database
        .prepare('select coalesce(sum(length(part.data)), 0) as bytes from part join message on part.message_id = message.id where message.session_id = ?')
        .get(sessionId) as { bytes: number }
    ).bytes,
  firstUserTextOf: (database, sessionId) => {
    const rows = database
      .prepare(
        `select message.id as message_id, message.data as message_data, part.data as part_data from message join part on part.message_id = message.id
         where message.session_id = ? and json_extract(message.data, '$.role') = 'user' order by message.time_created, message.id, part.id limit 20`
      )
      .all(sessionId) as unknown as PartRow[]
    return messagesFromParts(rows)[0]?.text ?? null
  },
  messagesOf: (database, sessionId, likePattern) => {
    const filter = likePattern === null ? '' : ` and part.data like ? escape '${LIKE_ESCAPE}'`
    const statement = database.prepare(
      `select message.id as message_id, message.data as message_data, part.data as part_data from message join part on part.message_id = message.id
       where message.session_id = ?${filter} order by message.time_created, message.id, part.id`
    )
    return messagesFromParts((likePattern === null ? statement.all(sessionId) : statement.all(sessionId, likePattern)) as unknown as PartRow[])
  }
}

const LAYOUTS = [SESSIONS_WITH_MESSAGES, SESSIONS_WITH_PARTS]

function hasTable(database: DatabaseSync, name: string): boolean {
  return database.prepare("select 1 from sqlite_master where type = 'table' and name = ?").get(name) !== undefined
}

function columnsOf(database: DatabaseSync, table: string): string[] {
  return (database.prepare(`pragma table_info(${table})`).all() as unknown as { name: string }[]).map((column) => column.name)
}

function readRows(database: DatabaseSync, layout: TableLayout): SessionRow[] {
  const columns = columnsOf(database, layout.sessionTable)
  const conditions = [columns.includes('parent_id') ? 'parent_id is null' : null, columns.includes('time_archived') ? 'time_archived is null' : null].filter(
    (condition) => condition !== null
  )
  const where = conditions.length === 0 ? '' : ` where ${conditions.join(' and ')}`
  return database.prepare(`select id, directory, title, time_updated from ${layout.sessionTable}${where} order by time_updated desc`).all() as unknown as SessionRow[]
}

export interface OpenCodeFamilyDatabase {
  listSessions: () => Promise<DatabaseSession[]>
  readMessages: (sessionId: string) => Promise<SessionMessage[]>
  readMatches: (sessionIds: string[], likePattern: string, maxSessions: number) => Promise<Map<string, SessionMessage[]>>
}

export function openCodeFamilyDatabase(databasePath: () => string): OpenCodeFamilyDatabase {
  const detailsCache = new Map<string, SessionDetails>()

  async function withDatabase<Result>(read: (database: DatabaseSync, layout: TableLayout) => Promise<Result>, fallback: Result): Promise<Result> {
    const path = databasePath()
    if (!existsSync(path)) {
      return fallback
    }
    let database: DatabaseSync | null = null
    try {
      database = new DatabaseSync(path, { readOnly: true })
      const opened = database
      const layout = LAYOUTS.find((candidate) => hasTable(opened, candidate.sessionTable))
      return layout === undefined ? fallback : await read(opened, layout)
    } catch {
      return fallback
    } finally {
      database?.close()
    }
  }

  function detailsOf(database: DatabaseSync, layout: TableLayout, row: SessionRow): SessionDetails {
    const cached = detailsCache.get(row.id)
    if (cached !== undefined && cached.updatedAt === row.time_updated) {
      return cached
    }
    const details = {
      updatedAt: row.time_updated,
      sizeBytes: layout.sizeOf(database, row.id),
      title: openCodeTitleOf(row.title, layout.firstUserTextOf(database, row.id))
    }
    detailsCache.set(row.id, details)
    return details
  }

  return {
    listSessions: () =>
      withDatabase(async (database, layout) => {
        const sessions: DatabaseSession[] = []
        for (const [index, row] of readRows(database, layout).entries()) {
          if (index % SESSIONS_PER_TURN === 0) {
            await nextTurn()
          }
          const details = detailsOf(database, layout, row)
          sessions.push({
            id: row.id,
            directory: row.directory === null || row.directory === '' ? null : normalize(row.directory),
            title: details.title,
            updatedAt: row.time_updated,
            sizeBytes: details.sizeBytes
          })
        }
        return sessions
      }, []),

    readMessages: (sessionId) => withDatabase(async (database, layout) => layout.messagesOf(database, sessionId, null), []),

    readMatches: (sessionIds, likePattern, maxSessions) =>
      withDatabase(async (database, layout) => {
        const found = new Map<string, SessionMessage[]>()
        for (const [index, sessionId] of sessionIds.entries()) {
          if (found.size >= maxSessions) {
            break
          }
          if (index % SESSIONS_PER_TURN === 0) {
            await nextTurn()
          }
          const messages = layout.messagesOf(database, sessionId, likePattern)
          if (messages.length > 0) {
            found.set(sessionId, messages)
          }
        }
        return found
      }, new Map<string, SessionMessage[]>())
  }
}
