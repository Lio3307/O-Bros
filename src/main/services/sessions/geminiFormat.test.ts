import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { readAllMessages } from './transcriptFormat'
import { geminiFormat, isGeminiChatFile } from './geminiFormat'

const createdFolders: string[] = []

async function writeChat(fileName: string, text: string, projectRoot: string | null): Promise<string> {
  const geminiTmp = await mkdtemp(join(tmpdir(), 'o-bros-gemini-test-'))
  createdFolders.push(geminiTmp)
  const projectFolder = join(geminiTmp, 'my-app')
  await mkdir(join(projectFolder, 'chats'), { recursive: true })
  if (projectRoot !== null) {
    await writeFile(join(projectFolder, '.project_root'), projectRoot, 'utf8')
  }
  const filePath = join(projectFolder, 'chats', fileName)
  await writeFile(filePath, text, 'utf8')
  return filePath
}

const BROKEN_LINE = '{"id": "m9", "type": "user", "content": "cut off'
const lines = (records: (object | string)[]) =>
  records.map((record) => (typeof record === 'string' ? record : JSON.stringify(record))).join('\n') + '\n'

afterEach(async () => {
  await Promise.all(createdFolders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })))
})

describe('geminiFormat', () => {
  it('reads the id, the project folder and the first user message from a chat file', async () => {
    const projectRoot = await mkdtemp(join(tmpdir(), 'o-bros-gemini-project-'))
    createdFolders.push(projectRoot)
    const filePath = await writeChat(
      'session-2026-11-22T10-00-abcd1234.jsonl',
      lines([
        { sessionId: 'abcd1234-0000-4000-8000-000000000001', projectHash: 'hash', startTime: '2026-11-22T10:00:00Z', kind: 'main' },
        { id: 'm1', type: 'user', content: [{ text: 'Fix the login bug' }], timestamp: '2026-11-22T10:00:01Z' }
      ]),
      projectRoot.toLowerCase()
    )

    const header = await geminiFormat.readHeader(filePath)

    expect(header.sessionId).toBe('abcd1234-0000-4000-8000-000000000001')
    expect(header.title).toBe('Fix the login bug')
    expect(header.projectPath?.toLowerCase()).toBe((await realpath(projectRoot)).toLowerCase())
  })

  it('keeps the latest copy of a message that was written again, and skips info lines and metadata updates', async () => {
    const filePath = await writeChat(
      'session-2026-11-22T10-00-abcd1234.jsonl',
      lines([
        { sessionId: 's1', startTime: '2026-11-22T10:00:00Z' },
        { id: 'm1', type: 'user', content: 'raw @file text', displayContent: 'Explain @src/app.ts' },
        { id: 'm2', type: 'gemini', content: 'It starts the' },
        { id: 'm3', type: 'info', content: 'Switched model' },
        { id: 'm2', type: 'gemini', content: 'It starts the server.', tokens: { input: 10 } },
        { $set: { lastUpdated: '2026-11-22T10:01:00Z', summary: 'App start-up' } },
        BROKEN_LINE
      ]),
      null
    )

    expect(await readAllMessages(geminiFormat, filePath)).toEqual([
      { role: 'user', text: 'Explain @src/app.ts' },
      { role: 'assistant', text: 'It starts the server.' }
    ])
    expect((await geminiFormat.readHeader(filePath)).projectPath).toBeNull()
  })

  it('reads the older single-file chat format', async () => {
    const chat = {
      sessionId: 'old-1',
      startTime: '2026-01-01T00:00:00Z',
      messages: [
        { id: 'a', type: 'user', content: 'Hello' },
        { id: 'b', type: 'gemini', content: [{ text: 'Hi' }, { functionCall: {} }] }
      ]
    }
    const filePath = await writeChat('session-2026-01-01T00-00-old1.json', JSON.stringify(chat), null)

    expect((await geminiFormat.readHeader(filePath)).sessionId).toBe('old-1')
    expect(await readAllMessages(geminiFormat, filePath)).toEqual([
      { role: 'user', text: 'Hello' },
      { role: 'assistant', text: 'Hi' }
    ])
  })

  it('lists only main chat files, not subagent chats or other files', () => {
    expect(isGeminiChatFile('session-2026-11-22T10-00-abcd1234.jsonl')).toBe(true)
    expect(isGeminiChatFile('session-2026-01-01T00-00-old1.json')).toBe(true)
    expect(isGeminiChatFile('abcd1234-0000-4000-8000-000000000001.jsonl')).toBe(false)
    expect(isGeminiChatFile('logs.json')).toBe(false)
  })

  it('finds a chat file by the start of the session id that Gemini puts in its name', () => {
    const filePath = join('tmp', 'my-app', 'chats', 'session-2026-11-22T10-00-abcd1234.jsonl')
    expect(geminiFormat.fileMightHold?.(filePath, 'abcd1234-0000-4000-8000-000000000001')).toBe(true)
    expect(geminiFormat.fileMightHold?.(filePath, 'ffff0000-0000-4000-8000-000000000001')).toBe(false)
  })
})
