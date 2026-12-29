import { describe, expect, it } from 'vitest'
import type { TerminalTab, WorkspaceTab } from '../../state/workspaceStore'
import { parseSession, serializeSession } from './sessionSnapshot'

const terminalTab: TerminalTab = {
  kind: 'terminal',
  id: 'tab-1',
  title: 'api',
  isTitleFromAgent: false,
  cwd: 'E:/work/api',
  createdAt: 1,
  layout: {
    kind: 'split',
    direction: 'horizontal',
    first: { kind: 'pane', paneId: 'pane-1' },
    second: { kind: 'pane', paneId: 'pane-2' }
  },
  panes: {
    'pane-1': {
      id: 'pane-1',
      title: 'api',
      cwd: 'E:/work/api',
      accounts: [{ provider: 'claude', configDir: 'C:/Users/me/.claude' }],
      startCommand: 'claude',
      agentCommand: 'claude',
      isAgentRunning: true
    },
    'pane-2': { id: 'pane-2', title: 'Terminal 2', cwd: 'E:/work/api', accounts: [], startCommand: null, agentCommand: null, isAgentRunning: false }
  },
  focusedPaneId: 'pane-2'
}

const fileTab: WorkspaceTab = { kind: 'file', id: 'tab-2', title: 'a.ts', path: 'E:/work/api/a.ts', isModified: true }

describe('session snapshot', () => {
  it('restores tabs and layout but never restarts a CLI or keeps unsaved marks', () => {
    const raw = serializeSession({ groups: [], tabs: [terminalTab, fileTab], activeTabId: 'tab-2', split: null })
    const restored = parseSession(raw)

    expect(restored?.activeTabId).toBe('tab-2')
    const restoredTerminal = restored?.tabs[0]
    expect(restoredTerminal?.kind === 'terminal' && restoredTerminal.panes['pane-1'].startCommand).toBeNull()
    expect(restoredTerminal?.kind === 'terminal' && restoredTerminal.panes['pane-1'].agentCommand).toBe('claude')
    expect(restoredTerminal?.kind === 'terminal' && restoredTerminal.panes['pane-1'].isAgentRunning).toBe(false)
    expect(restoredTerminal?.kind === 'terminal' && restoredTerminal.layout).toEqual(terminalTab.layout)
    expect(restored?.tabs[1]).toEqual({ ...fileTab, isModified: false })
  })

  it('comes back as a plain terminal when its agent had ended, and keeps the conversation otherwise', () => {
    const restoredPane = (changes: object) => {
      const pane = { ...terminalTab.panes['pane-1'], conversationId: 'talk', agentSince: 5, ...changes }
      const tab = parseSession(JSON.stringify({ tabs: [{ ...terminalTab, panes: { ...terminalTab.panes, 'pane-1': pane } }], activeTabId: 'tab-1' }))?.tabs[0]
      return tab?.kind === 'terminal' ? tab.panes['pane-1'] : null
    }
    expect(restoredPane({ hasAgentEnded: true, isAgentRunning: false })).toMatchObject({ agentCommand: null })
    expect(restoredPane({ isAgentRunning: false })).toMatchObject({ agentCommand: 'claude', conversationId: 'talk', agentSince: 5 })
  })

  it('treats a tab named after its agent by an older version as named by the agent, but keeps other names', () => {
    const savedBefore = (title: string) => {
      const { isTitleFromAgent: _left, ...tab } = { ...terminalTab, title }
      const restored = parseSession(JSON.stringify({ tabs: [tab], activeTabId: 'tab-1' }))?.tabs[0]
      return restored?.kind === 'terminal' && restored.isTitleFromAgent
    }
    expect(savedBefore('Claude')).toBe(true)
    expect(savedBefore('review')).toBe(false)
  })

  it('remembers which numbers were automatic', () => {
    const numbered = { ...terminalTab, title: '1', hasNumberTitle: true }
    const restored = parseSession(serializeSession({ groups: [], tabs: [numbered, { ...terminalTab, id: 'typed', title: '2' }], activeTabId: null, split: null }))
    expect(restored?.tabs.map((tab) => tab.kind === 'terminal' && tab.hasNumberTitle)).toEqual([true, false])
  })

  it('reads the single account that older versions saved', () => {
    const account = { provider: 'codex', configDir: 'C:/me/.codex-work' }
    const { accounts: _new, ...pane } = terminalTab.panes['pane-1']
    const tab = { ...terminalTab, panes: { ...terminalTab.panes, 'pane-1': { ...pane, account } } }
    const [restored] = parseSession(JSON.stringify({ tabs: [tab], activeTabId: null, split: null }))?.tabs ?? []
    expect(restored?.kind === 'terminal' && restored.panes['pane-1'].accounts).toEqual([account])
  })

  it('keeps groups and pins, and ignores a broken group', () => {
    const group = { id: 'g', name: 'API', isPinned: true, isCollapsed: true }
    const tabs = [{ ...terminalTab, groupId: 'g' }, { ...terminalTab, id: 'tab-3', isPinned: true }]
    const restored = parseSession(JSON.stringify({ tabs, groups: [group, { id: 4 }], activeTabId: 'tab-1', split: null }))
    expect(restored?.groups).toEqual([group])
    expect(restored?.tabs.map((tab) => tab.kind === 'terminal' && [tab.groupId, tab.isPinned])).toEqual([['g', undefined], [undefined, true]])
  })

  it('returns null for missing or broken data', () => {
    expect(parseSession(null)).toBeNull()
    expect(parseSession('not json')).toBeNull()
    expect(parseSession('{"tabs": 4}')).toBeNull()
  })

  it('skips a terminal tab whose layout points to a missing pane', () => {
    const broken = { ...terminalTab, panes: { 'pane-1': terminalTab.panes['pane-1'] } }
    const restored = parseSession(serializeSession({ groups: [], tabs: [broken, fileTab], activeTabId: 'tab-1', split: null }))
    expect(restored?.tabs).toHaveLength(1)
    expect(restored?.activeTabId).toBe('tab-2')
  })

  it('keeps the size of a split across a restart', () => {
    const resized: TerminalTab = {
      ...terminalTab,
      layout: { ...(terminalTab.layout as Extract<TerminalTab['layout'], { kind: 'split' }>), ratio: 0.3 }
    }
    const restored = parseSession(serializeSession({ groups: [], tabs: [resized], activeTabId: 'tab-1', split: null }))
    const layout = restored?.tabs[0].kind === 'terminal' ? restored.tabs[0].layout : null
    expect(layout?.kind === 'split' && layout.ratio).toBe(0.3)
  })

  it('limits a saved split size that is out of range and ignores one that is not a number', () => {
    const raw = JSON.stringify({
      tabs: [{ ...terminalTab, layout: { ...terminalTab.layout, ratio: 5 } }],
      activeTabId: 'tab-1'
    })
    const tooLarge = parseSession(raw)?.tabs[0]
    expect(tooLarge?.kind === 'terminal' && tooLarge.layout.kind === 'split' && tooLarge.layout.ratio).toBe(0.85)

    const notANumber = JSON.stringify({
      tabs: [{ ...terminalTab, layout: { ...terminalTab.layout, ratio: 'wide' } }],
      activeTabId: 'tab-1'
    })
    const ignored = parseSession(notANumber)?.tabs[0]
    expect(ignored?.kind === 'terminal' && ignored.layout.kind === 'split' && ignored.layout.ratio).toBeUndefined()
  })

  it('keeps a split only when both of its tabs came back', () => {
    const split = { first: 'tab-1', second: 'tab-2', direction: 'horizontal', ratio: 0.4 }
    const both = parseSession(JSON.stringify({ tabs: [terminalTab, fileTab], activeTabId: 'tab-1', split }))
    expect(both?.split).toEqual(split)
    const oneMissing = parseSession(JSON.stringify({ tabs: [terminalTab], activeTabId: 'tab-1', split }))
    expect(oneMissing?.split).toBeNull()
  })
})
