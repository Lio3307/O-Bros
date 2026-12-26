import { expect, test } from '@playwright/test'
import { delimiter } from 'node:path'
import { openTerminalIn } from './appSetup'
import { launchApp, type RunningApp } from './launchApp'
import { readProof, savedOutput, typeInTerminal } from './terminalHelpers'

const FOLDER_WINDOWS_ALWAYS_LISTS = 'wbem'

let app: RunningApp

test.skip(process.platform !== 'win32', 'only Windows keeps the PATH of new programs in the registry')

test.afterEach(async () => {
  await app.close()
})

test('a new terminal finds a program folder that was added to PATH after O-BROS started', async () => {
  test.setTimeout(90_000)
  const pathKey = Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH'
  const folders = (process.env[pathKey] ?? '').split(delimiter)
  const pathBeforeInstall = folders.filter((folder) => !folder.toLowerCase().includes(FOLDER_WINDOWS_ALWAYS_LISTS)).join(delimiter)
  app = await launchApp({ environment: { [pathKey]: pathBeforeInstall } })

  await openTerminalIn(app)
  await typeInTerminal(app, savedOutput('"PATH=$env:Path"', 'path-proof.txt'))
  await expect.poll(() => readProof(app, 'path-proof.txt'), { timeout: 40_000 }).toContain('PATH=')
  expect((await readProof(app, 'path-proof.txt')).toLowerCase()).toContain(FOLDER_WINDOWS_ALWAYS_LISTS)
})
