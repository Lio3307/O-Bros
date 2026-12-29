import { errorMessageOf } from '../../shared/errorText'
import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { IpcChannel } from '../../shared/ipc'
import { devServerUrl } from '../runMode'
import { isTrustedSender } from './trustedSender'
import { noteRequest } from '../services/logging/freezeRecorder'
import { writeLog } from '../services/logging/logFile'

function isFromOBros(channel: string, event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  if (isTrustedSender(event.senderFrame?.url)) {
    return true
  }
  writeLog('error', `Refused ${channel} from a page that is not O-BROS`)
  return false
}

function refuseUntrustedMessages(): void {
  const on = ipcMain.on.bind(ipcMain)
  ipcMain.on = (channel, listener) =>
    on(channel, (event, ...args) => {
      if (isFromOBros(channel, event)) {
        listener(event, ...args)
      }
    })
}

export function reportHandlerErrors(): void {
  refuseUntrustedMessages()
  const handle = ipcMain.handle.bind(ipcMain)
  ipcMain.handle = (channel, listener) =>
    handle(channel, async (event, ...args) => {
      if (!isFromOBros(channel, event)) {
        throw new Error('This request did not come from the O-BROS window.')
      }
      noteRequest(channel)
      try {
        return await listener(event, ...args)
      } catch (error) {
        const message = `${channel}: ${errorMessageOf(error)}`
        writeLog('error', message)
        if (devServerUrl() !== null && !event.sender.isDestroyed()) {
          event.sender.send(IpcChannel.appHandlerError, message)
        }
        throw error
      }
    })
}
