import type { RunningApp } from './launchApp'

export async function chooseInDialog(app: RunningApp, path: string): Promise<void> {
  await app.application.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [chosen] })
  }, path)
}

export async function showShellAgent(app: RunningApp, command: string): Promise<void> {
  await app.window.evaluate((launchers) => {
    localStorage.setItem('o-bros.agentLaunchers', launchers)
    localStorage.setItem('o-bros.shownAgents', JSON.stringify(['shell-agent']))
  }, JSON.stringify([{ id: 'shell-agent', name: 'ShellAgent', command }]))
  await app.window.reload()
  await app.window.waitForSelector('.rail')
}
