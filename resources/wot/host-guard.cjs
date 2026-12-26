'use strict'

const { existsSync } = require('node:fs')
const { delimiter, join, resolve } = require('node:path')
const { askForDecision, isConnected, runGuard, runProgram, stop, wasCutByWindows } = require('./guard-common.cjs')

const [tool, ...toolArguments] = process.argv.slice(2)
const isWindows = process.platform === 'win32'
const ownFolder = join(__dirname, 'host-guard')

function sameFolder(first, second) {
  const normalize = (folder) => {
    const full = resolve(folder)
    return isWindows ? full.toLowerCase() : full
  }
  return normalize(first) === normalize(second)
}

function findRealTool() {
  const fileName = isWindows ? `${tool}.exe` : tool
  for (const folder of (process.env.PATH || '').split(delimiter)) {
    if (folder === '' || sameFolder(folder, ownFolder)) {
      continue
    }
    const candidate = join(folder, fileName)
    if (existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

function blockedMessage(action, reason) {
  return [
    `${tool.toUpperCase()}_BLOCKED: O-BROS did not let this agent run ${action}. ${reason}`,
    `Do not try again in another way (no full path to ${tool}, no API call, script or alias).`,
    'Tell the user what you wanted to do and ask them. Only run it again after the user says yes.'
  ].join('\n')
}

async function main() {
  if (wasCutByWindows()) {
    stop(
      `ERROR: Windows cut this ${tool} command at its first line break, so O-BROS did not run it. ` +
        'Put the text in a file and pass the file (for example --body-file), or run the command from Git Bash.'
    )
  }
  const realTool = findRealTool()
  if (realTool === null) {
    stop(`${tool} is not installed on this computer. Install it from O-BROS: Settings → Integrations.`)
  }
  if (!isConnected()) {
    process.exit(runProgram(tool, realTool, toolArguments))
  }
  const decision = await askForDecision({ route: '/host-check', commandArguments: toolArguments, body: { tool }, blockedMessage, unreachableAction: tool })
  process.exit(runProgram(tool, realTool, decision.arguments))
}

runGuard(main)
