import { ipcMain } from 'electron'
import { IpcChannel } from '../../shared/ipc'
import { listActivity } from '../services/activity/activityLog'
import { listLiveAgents } from '../services/activity/liveAgents'

export function registerActivityIpc(): void {
  ipcMain.handle(IpcChannel.activityList, () => listActivity())
  ipcMain.handle(IpcChannel.activityLive, () => listLiveAgents())
}
