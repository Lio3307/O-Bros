import { terminalLabel } from '../../../shared/terminalNames'
import { agentLabelOf } from '../../../shared/agentLaunchers'
import { describePaneNotice, type PaneNotice } from '../../../shared/paneNoticeText'
import { useAgentCatalogStore } from '../../state/agentCatalogStore'
import { useAgentLaunchersStore } from '../../state/agentLaunchersStore'
import { useAttentionStore } from '../../state/attentionStore'
import { useLayoutStore } from '../../state/layoutStore'
import { useTerminalSettingsStore } from '../../state/terminalSettingsStore'
import { useWorkspaceStore, type TerminalPaneInfo, type TerminalTab } from '../../state/workspaceStore'
import { isAgentPane } from './agentStatusTracking'
import { findTabOfPane, goToPane } from './goToPane'
import { showGroupedNotice } from './noticeGrouping'
import { panesNamedAfterTab } from './tabJoin'

function isUserWatching(tab: TerminalTab): boolean {
  const isTabShown = useWorkspaceStore.getState().activeTabId === tab.id && useLayoutStore.getState().section === 'projects'
  return isTabShown && document.hasFocus()
}

function agentLabelOfPane(pane: TerminalPaneInfo): string | null {
  return isAgentPane(pane.id) && pane.agentCommand !== null ? agentLabelOf(pane.agentCommand, useAgentLaunchersStore.getState().launchers, useAgentCatalogStore.getState().registry) : null
}

export function announceForPane(paneId: string, notice: PaneNotice): void {
  const tab = findTabOfPane(paneId)
  if (tab === null || isUserWatching(tab)) {
    return
  }
  useAttentionStore.getState().mark(tab.id)
  const pane = panesNamedAfterTab(tab)[paneId]
  const agentLabel = agentLabelOfPane(pane)
  if (agentLabel !== null && useTerminalSettingsStore.getState().notifyWhenFinished) {
    const text = describePaneNotice(notice, { agentLabel, terminalName: terminalLabel(pane.title), folder: pane.cwd })
    showGroupedNotice({ ...text, open: () => goToPane(paneId) })
  }
}
