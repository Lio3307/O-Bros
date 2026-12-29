import { typeWhenReady } from '../services/terminalTyping'
import { ipcMain } from 'electron'
import { IpcChannel, type ExpectedAgent, type PtyCreateRequest } from '../../shared/ipc'
import { noteTerminalInputForAgents, panesStillRunningAgents } from '../services/activity/typedAgents'
import { createTerminal, killTerminal, resizeTerminal, writeToTerminal } from '../services/ptyManager'

export function registerPtyIpc(): void {
  ipcMain.handle(IpcChannel.ptyCreate, (event, request: PtyCreateRequest) => {
    return createTerminal(event.sender, request)
  })
  ipcMain.on(IpcChannel.ptyInput, (_event, id: string, data: string) => {
    writeToTerminal(id, data)
    noteTerminalInputForAgents(data)
  })
  ipcMain.on(IpcChannel.ptyResize, (_event, id: string, columns: number, rows: number) =>
    resizeTerminal(id, columns, rows)
  )
  ipcMain.on(IpcChannel.ptyKill, (_event, id: string) => killTerminal(id))
  ipcMain.handle(IpcChannel.ptyRunningAgents, (_event, panes: ExpectedAgent[]) => panesStillRunningAgents(panes))
  ipcMain.handle(IpcChannel.ptyTypeWhenReady, (_event, id: unknown, text: unknown) => typeWhenReady(String(id), String(text)))
}
