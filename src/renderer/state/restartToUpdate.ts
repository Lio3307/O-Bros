import { describeRestartImpact } from '../../shared/restartImpact'
import { rememberAgentsBeforeClose } from './agentsBeforeClose'
import { askToConfirm } from './confirmStore'
import { saveSessionNow } from './sessionPersistence'
import { useWorkspaceStore } from './workspaceStore'

export async function restartToUpdate(): Promise<void> {
  const [runningTasks] = await Promise.all([window.api.app.listRunningTasks().catch(() => []), rememberAgentsBeforeClose()])
  const unsavedFileCount = useWorkspaceStore
    .getState()
    .tabs.filter((tab) => tab.kind === 'file' && tab.isModified).length

  const impact = describeRestartImpact(runningTasks.length, unsavedFileCount)
  if (impact !== null) {
    const isConfirmed = await askToConfirm({
      title: 'Restart to update?',
      message: impact,
      confirmLabel: 'Restart and install',
      tone: 'warning'
    })
    if (!isConfirmed) {
      return
    }
  }
  saveSessionNow()
  await window.api.updater.install()
}
