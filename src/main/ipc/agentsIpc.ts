import { addNewlyInstalledFoldersToPath } from '../services/systemPath'
import { ipcMain } from 'electron'
import { IpcChannel } from '../../shared/ipc'
import { loadAcpRegistry } from '../services/agents/acpRegistryClient'
import { listPathCommands } from '../services/agents/agentDetector'
import { loadAgentLogo } from '../services/agents/agentLogos'
import { loadAgentSessionRules } from '../services/agents/agentSessionRules'

export function registerAgentsIpc(): void {
  ipcMain.handle(IpcChannel.agentsCommands, async () => {
    await addNewlyInstalledFoldersToPath()
    return listPathCommands()
  })
  ipcMain.handle(IpcChannel.agentsRegistry, () => loadAcpRegistry())
  ipcMain.handle(IpcChannel.agentsSessionRules, () => loadAgentSessionRules())
  ipcMain.handle(IpcChannel.agentsLogo, (_event, command: string) => loadAgentLogo(String(command)))
}
