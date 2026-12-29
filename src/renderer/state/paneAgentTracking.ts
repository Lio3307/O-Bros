import { agentLabelOf } from '../../shared/agentLaunchers'
import { useAgentCatalogStore } from './agentCatalogStore'
import { useAgentLaunchersStore } from './agentLaunchersStore'
import { useWorkspaceStore } from './workspaceStore'

export function startPaneAgentTracking(): () => void {
  const stopAgentChanges = window.api.pty.onAgentChanged(({ id, agentCommand }) => {
    if (agentCommand === null) {
      useWorkspaceStore.getState().endPaneAgent(id)
      return
    }
    const label = agentLabelOf(agentCommand, useAgentLaunchersStore.getState().launchers, useAgentCatalogStore.getState().registry)
    useWorkspaceStore.getState().setPaneAgent(id, { command: agentCommand, label })
  })
  const stopExits = window.api.pty.onExit(({ id }) => useWorkspaceStore.getState().setPaneAgent(id, null))
  return () => {
    stopAgentChanges()
    stopExits()
  }
}
