import { errorStackOf } from '../shared/errorText'
import { app, BrowserWindow, Menu } from 'electron'
import { join } from 'node:path'
import { buildApplicationMenu } from './applicationMenu'
import { registerAccountsIpc } from './ipc/accountsIpc'
import { registerActivityIpc } from './ipc/activityIpc'
import { registerLanguageServersIpc } from './ipc/languageServersIpc'
import { stopAllLanguageServers } from './services/languageServers/languageServerSessions'
import { registerAgentsIpc } from './ipc/agentsIpc'
import { reportHandlerErrors } from './ipc/handlerErrors'
import { registerAppIpc } from './ipc/appIpc'
import { registerAppearanceIpc } from './ipc/appearanceIpc'
import { registerIntegrationsIpc } from './ipc/integrationsIpc'
import { registerFilesIpc } from './ipc/filesIpc'
import { registerGitIpc } from './ipc/gitIpc'
import { registerHistoryIpc } from './ipc/historyIpc'
import { registerPortsIpc } from './ipc/portsIpc'
import { registerProjectsIpc } from './ipc/projectsIpc'
import { registerPtyIpc } from './ipc/ptyIpc'
import { registerResourcesIpc } from './ipc/resourcesIpc'
import { registerShellIpc } from './ipc/shellIpc'
import { registerStorageIpc } from './ipc/storageIpc'
import { registerUpdaterIpc } from './ipc/updaterIpc'
import { registerToolsIpc } from './ipc/toolsIpc'
import { registerWotIpc } from './ipc/wotIpc'
import { registerSettingsBackupIpc } from './ipc/settingsBackupIpc'
import { killAllTerminals, stopStartingTerminals, waitForTerminalsToEnd } from './services/ptyManager'
import { unwatchAllFiles } from './services/fileWatcher'
import { startFreezeRecorder } from './services/logging/freezeRecorder'
import { writeLog } from './services/logging/logFile'
import { setBridgeTarget } from './services/wot/rendererBridge'
import { startTypedAgentWatch } from './services/activity/typedAgents'
import { startUniversalHistory, stopUniversalHistory } from './services/universalHistory/universalHistory'
import { startWotServer, stopWotServer } from './services/wot/wotServer'
import { guardWindowClose } from './closeGuard'
import { createMainWindow } from './window'
import { closeWarmPowerShell } from './services/resources/warmPowerShell'
import { applyHardwareAccelerationSetting } from './hardwareAcceleration'
import { dataFolderName } from './runMode'

function keepDataFolderName(): void {
  if (!app.commandLine.hasSwitch('user-data-dir')) {
    app.setPath('userData', join(app.getPath('appData'), dataFolderName()))
  }
}

keepDataFolderName()

applyHardwareAccelerationSetting()

function registerAllIpc(): void {
  reportHandlerErrors()
  registerPtyIpc()
  registerAgentsIpc()
  registerAccountsIpc()
  registerProjectsIpc()
  registerFilesIpc()
  registerGitIpc()
  registerHistoryIpc()
  registerResourcesIpc()
  registerToolsIpc()
  registerShellIpc()
  registerAppIpc()
  registerAppearanceIpc()
  registerIntegrationsIpc()
  registerPortsIpc()
  registerActivityIpc()
  registerLanguageServersIpc()
  registerStorageIpc()
  registerUpdaterIpc()
  registerWotIpc()
  registerSettingsBackupIpc()
}

function openMainWindow(): void {
  const window = createMainWindow()
  setBridgeTarget(window.webContents)
  guardWindowClose(window)
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(buildApplicationMenu())
  registerAllIpc()
  startWotServer()
  openMainWindow()
  startTypedAgentWatch()
  startUniversalHistory()
  startFreezeRecorder()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      openMainWindow()
    }
  })
})

process.on('uncaughtExceptionMonitor', (error) => writeLog('error', 'Uncaught error: ' + errorStackOf(error)))
process.on('unhandledRejection', (reason) => writeLog('error', 'Unhandled rejection: ' + errorStackOf(reason)))
app.on('child-process-gone', (_event, details) =>
  writeLog('error', 'A helper process stopped: ' + details.type + ' (' + details.reason + ')')
)

let haveTerminalsEnded = false

function quitAfterTerminals(): void {
  haveTerminalsEnded = true
  app.quit()
}

app.on('will-quit', (event) => {
  if (haveTerminalsEnded) {
    return
  }
  event.preventDefault()
  stopStartingTerminals()
  closeWarmPowerShell()
  stopWotServer()
  stopUniversalHistory()
  killAllTerminals()
  unwatchAllFiles()
  stopAllLanguageServers()
  void waitForTerminalsToEnd().then(() => setImmediate(quitAfterTerminals))
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
