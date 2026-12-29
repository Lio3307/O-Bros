import { quickOpen, selectProject } from './appSetup'
import { expect, test } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchApp, type RunningApp } from './launchApp'
import { installProjectTool, listProjectTools, reloadAndTrust } from './projectToolSetup'

const SHOTS = process.env.APPEARANCE_SHOTS
const LONG_VALUE = 'sha512-'.padEnd(400, 'x')
const LOCK = `{\n  "lockfileVersion": 2,\n  "workspaces": {\n    "": {\n      "name": "learn-svelte",\n    },\n  },\n  "packages": {\n    "@jridgewell/gen-mapping": ["@jridgewell/gen-mapping@0.3.13", "", {}, "${LONG_VALUE}"],\n  }\n}\n`

let app: RunningApp

test.afterEach(async () => {
  await app.close()
})

test('line numbers stay readable when long lines scroll sideways, and fold arrows show on hover', async () => {
  app = await launchApp()
  await writeFile(join(app.projectFolder, 'bun.lock'), LOCK, 'utf8')
  await selectProject(app)
  await quickOpen(app, 'bun.lock')
  await expect(app.window.locator('.cm-content')).toContainText('lockfileVersion')

  await app.window.locator('.cm-scroller').evaluate((scroller) => {
    scroller.scrollLeft = 300
  })
  const gutterAlpha = await app.window.locator('.cm-gutters').evaluate((gutters) => {
    const color = getComputedStyle(gutters).backgroundColor
    const inside = color.slice(color.indexOf('(') + 1, color.lastIndexOf(')'))
    const parts = inside.includes('/') ? [inside.slice(inside.indexOf('/') + 1)] : inside.split(',').slice(3)
    return parts.length === 0 ? 1 : Number(parts[0])
  })
  expect(gutterAlpha).toBe(1)

  const openArrow = app.window.locator('.cm-fold-marker-open').first()
  await expect(openArrow.locator('svg')).toHaveCount(1)
  await app.window.locator('.cm-content').hover()
  await expect.poll(() => openArrow.evaluate((marker) => Number(getComputedStyle(marker).opacity))).toBe(0)
  await app.window.locator('.cm-lineNumbers').hover()
  await expect.poll(() => openArrow.evaluate((marker) => Number(getComputedStyle(marker).opacity))).toBe(1)
  if (SHOTS !== undefined) {
    await app.window.locator('.cm-editor').screenshot({ path: `${SHOTS}/editor-gutter.png` })
  }

  await openArrow.click()
  await expect(app.window.locator('.cm-foldPlaceholder')).toHaveCount(1)
  const closedArrow = app.window.locator('.cm-fold-marker-closed').first()
  await app.window.locator('.cm-content').hover()
  await expect.poll(() => closedArrow.evaluate((marker) => Number(getComputedStyle(marker).opacity))).toBe(1)
})

const WATCH_LIST_MS = 6000
const SERVER_WITHOUT_PROBLEMS = `
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
let received = Buffer.alloc(0)
function send(message) {
  const body = JSON.stringify({ jsonrpc: '2.0', ...message })
  process.stdout.write('Content-Length: ' + Buffer.byteLength(body) + '\\r\\n\\r\\n' + body)
}
function answer(message) {
  if (message.method === 'initialize') {
    send({ id: message.id, result: { capabilities: { textDocumentSync: 1 } } })
  } else if (message.method === 'textDocument/didOpen') {
    const { uri } = message.params.textDocument
    setInterval(() => {
      send({ method: 'textDocument/publishDiagnostics', params: { uri, diagnostics: [] } })
      writeFileSync(join(__dirname, 'last-answer.txt'), String(Date.now()))
    }, 500)
  } else if (message.id !== undefined) {
    send({ id: message.id, result: null })
  }
}
process.stdin.on('data', (chunk) => {
  received = Buffer.concat([received, chunk])
  for (;;) {
    const headerEnd = received.indexOf('\\r\\n\\r\\n')
    if (headerEnd === -1) return
    const length = Number(received.subarray(0, headerEnd).toString().toLowerCase().split('content-length:')[1].split('\\r\\n')[0])
    const end = headerEnd + 4 + length
    if (received.length < end) return
    const message = JSON.parse(received.subarray(headerEnd + 4, end).toString())
    received = received.subarray(end)
    answer(message)
  }
})
`
const QUIET_SERVER = {
  'quiet-server.cjs': SERVER_WITHOUT_PROBLEMS,
  'typescript-language-server.cmd': '@node "%~dp0quiet-server.cjs"\r\n',
  'typescript-language-server': '#!/bin/sh\nexec node "$(dirname "$0")/quiet-server.cjs"\n'
}

const LINTER_WITH_40_PROBLEMS = `
const messages = Array.from({ length: 40 }, (_, index) => ({ ruleId: 'no-unused-vars', severity: 1, message: 'f' + index + ' is defined but never used.', line: 1, column: 1, endLine: 1, endColumn: 9 }))
process.stdin.resume().on('end', () => console.log(JSON.stringify([{ messages }])))
`

test('the problem list of a line with many problems fits on screen, scrolls, and stays still while hovered', async () => {
  app = await launchApp({ binFiles: QUIET_SERVER })
  const manyUnused = Array.from({ length: 40 }, (_, index) => `function f${index}(e){}`).join(';')
  await writeFile(join(app.projectFolder, 'bundle.js'), `(function(){${manyUnused}})()\n`, 'utf8')
  await installProjectTool(app, 'eslint', LINTER_WITH_40_PROBLEMS)
  await listProjectTools(app, ['eslint'])
  await reloadAndTrust(app)
  await selectProject(app)
  await quickOpen(app, 'bundle.js')
  const marker = app.window.locator('.cm-lint-marker').first()
  await marker.waitFor({ state: 'visible', timeout: 30_000 })

  await app.window.evaluate(() => {
    const itemCounts: number[] = []
    Object.assign(window, { shownItemCounts: itemCounts })
    new MutationObserver((records) => {
      for (const node of records.flatMap((record) => [...record.addedNodes])) {
        const shown = node instanceof HTMLElement ? (node.matches('.cm-tooltip-lint') ? node : node.querySelector('.cm-tooltip-lint')) : null
        if (shown !== null) {
          itemCounts.push(shown.querySelectorAll('li').length)
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
  })
  const list = app.window.locator('.cm-tooltip-lint')
  await expect(async () => {
    await app.window.locator('.cm-lineNumbers').hover()
    await marker.hover()
    await expect(list).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 20_000 })
  await expect.poll(() => list.locator('li').count()).toBeGreaterThan(10)
  const listShownAt = Date.now()
  await app.window.evaluate(() => {
    const { shownItemCounts } = window as unknown as { shownItemCounts: number[] }
    shownItemCounts.splice(0, shownItemCounts.length - 1)
  })
  await app.window.waitForTimeout(WATCH_LIST_MS)
  const lastServerAnswer = Number(await readFile(join(app.projectFolder, '..', 'bin', 'last-answer.txt'), 'utf8'))
  expect(lastServerAnswer, 'the language server answered while the list was open').toBeGreaterThan(listShownAt + 1000)
  const shownItemCounts = await app.window.evaluate(() => (window as unknown as { shownItemCounts: number[] }).shownItemCounts)
  expect(new Set(shownItemCounts).size, `the list was rebuilt with nothing new: ${shownItemCounts.join(', ')}`).toBe(shownItemCounts.length)

  const [listBox, markerBox, windowHeight] = await Promise.all([list.boundingBox(), marker.boundingBox(), app.window.evaluate(() => window.innerHeight)])
  expect(listBox?.height ?? 0).toBeLessThanOrEqual(321)
  expect((listBox?.y ?? 0) + (listBox?.height ?? 0)).toBeLessThanOrEqual(windowHeight)
  expect(listBox?.y ?? 0).toBeGreaterThanOrEqual((markerBox?.y ?? 0) + (markerBox?.height ?? 0) - 1)
  expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
})
