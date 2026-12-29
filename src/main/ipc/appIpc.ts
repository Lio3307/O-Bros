import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { IpcChannel } from '../../shared/ipc'
import { closeWindowAndStopTasks, listenForCloseAnswers } from '../closeGuard'
import { isHardwareAccelerationOnThisRun } from '../hardwareAcceleration'
import { loadSettings, saveSettings } from '../settings'
import { recordWindowFreeze } from '../services/logging/freezeRecorder'
import { logDirectory, writeLog } from '../services/logging/logFile'
import { LOG_LEVELS, type LogLevel } from '../services/logging/logLine'
import { readRunningTasks } from '../services/resources/runningTasks'

export function registerAppIpc(): void {
  listenForCloseAnswers()
  ipcMain.handle(IpcChannel.appListRunningTasks, () => readRunningTasks())
  ipcMain.on(IpcChannel.appLog, (_event, level: LogLevel, message: string) => {
    if (LOG_LEVELS.includes(level) && typeof message === 'string') {
      writeLog(level, 'Interface: ' + message)
    }
  })
  ipcMain.on(IpcChannel.appFreeze, (_event, stoppedMs: unknown, sinceReturnMs: unknown) => {
    if (typeof stoppedMs === 'number') {
      recordWindowFreeze(stoppedMs, typeof sinceReturnMs === 'number' ? sinceReturnMs : null)
    }
  })
  ipcMain.handle(IpcChannel.appOpenLogFolder, async () => {
    await shell.openPath(logDirectory())
  })
  ipcMain.handle(IpcChannel.appHardwareAcceleration, async () => ({
    isSaved: (await loadSettings()).useHardwareAcceleration,
    isActive: isHardwareAccelerationOnThisRun()
  }))
  ipcMain.handle(IpcChannel.appSetHardwareAcceleration, async (_event, isEnabled: boolean) => {
    await saveSettings({ ...(await loadSettings()), useHardwareAcceleration: isEnabled === true })
  })
  ipcMain.handle(IpcChannel.appRestart, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    app.relaunch()
    if (window !== null) {
      await closeWindowAndStopTasks(window)
    }
    app.quit()
  })
  ipcMain.handle(IpcChannel.appConfirmClose, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (window !== null) {
      await closeWindowAndStopTasks(window)
    }
  })
}
