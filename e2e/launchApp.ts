import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'

export interface RunningApp {
  application: ElectronApplication
  window: Page
  projectFolder: string
  homeFolder: string | null
  closeAndReopen: () => Promise<void>
  close: () => Promise<void>
}

const PROJECT_ROOT = resolve(__dirname, '..')

export interface LaunchOptions {
  separateHome?: boolean
  withoutProjectFolders?: boolean
  binFiles?: Record<string, string>
  extraArgs?: string[]
  settings?: Record<string, unknown>
  environment?: Record<string, string>
  homeFiles?: Record<string, string>
  userDataFiles?: Record<string, string>
}

export async function launchApp(options: LaunchOptions = {}): Promise<RunningApp> {
  const workFolder = await mkdtemp(join(tmpdir(), 'o-bros-e2e-'))
  const projectFolder = join(workFolder, 'sample-project')
  const userDataFolder = join(workFolder, 'user-data')

  await mkdir(projectFolder)
  await mkdir(userDataFolder)
  await writeFile(join(projectFolder, 'notes.txt'), 'first line\n', 'utf8')
  for (const [fileName, content] of Object.entries(options.userDataFiles ?? {})) {
    await writeFile(join(userDataFolder, fileName), content, 'utf8')
  }
  await writeFile(join(userDataFolder, 'settings.json'), JSON.stringify({ projectRoots: options.withoutProjectFolders === true ? [] : [projectFolder], ...options.settings }), 'utf8')

  const environment: Record<string, string | undefined> = { ...process.env }
  const homeFolder = options.separateHome === true ? join(workFolder, 'home') : null
  if (homeFolder !== null) {
    await mkdir(homeFolder)
    environment.USERPROFILE = homeFolder
    environment.HOME = homeFolder
    for (const [relativePath, content] of Object.entries(options.homeFiles ?? {})) {
      await mkdir(dirname(join(homeFolder, relativePath)), { recursive: true })
      await writeFile(join(homeFolder, relativePath), content, 'utf8')
    }
  }
  if (options.binFiles !== undefined) {
    const binFolder = join(workFolder, 'bin')
    await mkdir(binFolder)
    for (const [fileName, content] of Object.entries(options.binFiles)) {
      await writeFile(join(binFolder, fileName), content, { encoding: 'utf8', mode: 0o755 })
    }
    const pathKey = Object.keys(environment).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH'
    environment[pathKey] = `${binFolder}${delimiter}${environment[pathKey] ?? ''}`
  }
  Object.assign(environment, options.environment)
  delete environment.ELECTRON_RENDERER_URL

  async function start(): Promise<Pick<RunningApp, 'application' | 'window'>> {
    const application = await electron.launch({
      args: [...(options.extraArgs ?? []), PROJECT_ROOT, `--user-data-dir=${userDataFolder}`],
      env: environment as Record<string, string>
    })
    const window = await application.firstWindow()
    await window.waitForSelector('.rail')
    return { application, window }
  }

  const running: RunningApp = {
    ...(await start()),
    projectFolder,
    homeFolder,
    closeAndReopen: async () => {
      const hasClosed = running.application.waitForEvent('close', { timeout: 60_000 })
      await running.application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
      await running.window
        .getByRole('dialog')
        .getByRole('button', { name: 'Stop everything and close' })
        .click({ timeout: 30_000 })
        .catch((error: unknown) => {
          if (!running.window.isClosed()) {
            throw error
          }
        })
      await hasClosed
      Object.assign(running, await start())
    },
    close: async () => {
      await running.window.evaluate('window.api.app.confirmClose()').catch(() => undefined)
      const appProcess = running.application.process()
      await running.application.close()
      await rm(workFolder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
      if (appProcess.exitCode !== null && appProcess.exitCode !== 0) {
        throw new Error(`O-BROS crashed while closing (exit code ${appProcess.exitCode}).`)
      }
    }
  }
  return running
}

export async function drawTerminalsAsText(app: RunningApp): Promise<void> {
  await app.window.evaluate(() => localStorage.setItem('o-bros.terminalGpuRendering', 'false'))
  await app.window.reload()
  await app.window.waitForSelector('.rail')
}
