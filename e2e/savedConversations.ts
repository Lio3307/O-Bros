import { mkdir, utimes, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { RunningApp } from './launchApp'

export interface SavedPane {
  id: string
  agentCommand: string | null
  conversationId?: string
}

function savedSession(cwd: string, panes: SavedPane[]): string {
  const [first, second] = panes
  const layout =
    second === undefined
      ? { kind: 'pane', paneId: first.id }
      : { kind: 'split', direction: 'horizontal', first: { kind: 'pane', paneId: first.id }, second: { kind: 'pane', paneId: second.id } }
  const paneRecords = Object.fromEntries(
    panes.map((pane) => [
      pane.id,
      { id: pane.id, title: pane.agentCommand ?? 'shell', cwd, account: null, startCommand: null, agentCommand: pane.agentCommand, isAgentRunning: true, conversationId: pane.conversationId }
    ])
  )
  return JSON.stringify({
    activeTabId: 'agents',
    split: null,
    tabs: [{ kind: 'terminal', id: 'agents', title: 'agents', isTitleFromAgent: false, cwd, createdAt: Date.now() - 600_000, layout, panes: paneRecords, focusedPaneId: first.id }]
  })
}

export async function writeClaudeConversation(app: RunningApp, sessionId: string, text: string, ageMs: number): Promise<void> {
  const folder = join(app.homeFolder ?? '', '.claude', 'projects', 'restore-test')
  await mkdir(folder, { recursive: true })
  const filePath = join(folder, `${sessionId}.jsonl`)
  await writeFile(filePath, `${JSON.stringify({ type: 'user', cwd: app.projectFolder, message: { content: text } })}\n`, 'utf8')
  const modified = new Date(Date.now() - ageMs)
  await utimes(filePath, modified, modified)
}

export async function writeGeminiConversation(app: RunningApp, sessionId: string, text: string): Promise<void> {
  const projectFolder = join(app.homeFolder ?? '', '.gemini', 'tmp', 'restore-test')
  await mkdir(join(projectFolder, 'chats'), { recursive: true })
  await writeFile(join(projectFolder, '.project_root'), app.projectFolder.toLowerCase(), 'utf8')
  const records = [
    { sessionId, startTime: new Date().toISOString(), kind: 'main' },
    { id: 'u1', type: 'user', content: [{ text }] }
  ]
  const fileName = `session-2026-11-22T10-00-${sessionId.slice(0, 8)}.jsonl`
  await writeFile(join(projectFolder, 'chats', fileName), records.map((record) => JSON.stringify(record)).join('\n') + '\n', 'utf8')
}

export async function restartWith(app: RunningApp, panes: SavedPane[], afterRestart = 'ask'): Promise<void> {
  await app.window.evaluate(
    ({ session, choice }) => {
      localStorage.setItem('o-bros.session', session)
      localStorage.setItem('o-bros.agentsAfterRestart', choice)
    },
    { session: savedSession(app.projectFolder, panes), choice: afterRestart }
  )
  await app.window.reload()
}
