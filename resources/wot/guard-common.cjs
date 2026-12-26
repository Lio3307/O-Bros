'use strict'

const { spawnSync } = require('node:child_process')

function stop(text) {
  process.stderr.write(text + '\n')
  process.exit(1)
}

function wasCutByWindows() {
  const commandLine = process.env.O_BROS_CMD_LINE || ''
  return commandLine.includes('\n') || commandLine.includes('\r')
}

function isConnected() {
  return Boolean(process.env.O_BROS_WOT_URL && process.env.O_BROS_WOT_TOKEN && process.env.O_BROS_WOT_PANE)
}

function runProgram(label, programPath, programArguments, extraEnvironment) {
  const environment = { ...process.env, ...extraEnvironment }
  delete environment.ELECTRON_RUN_AS_NODE
  delete environment.O_BROS_CMD_LINE
  const result = spawnSync(programPath, programArguments, { stdio: 'inherit', env: environment, windowsHide: !process.stdout.isTTY })
  if (result.error) {
    stop(`ERROR: Could not run ${label}: ${result.error.message}`)
  }
  return result.status === null ? 1 : result.status
}

async function post(route, commandArguments, body) {
  const response = await fetch(process.env.O_BROS_WOT_URL + route, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-wot-token': process.env.O_BROS_WOT_TOKEN },
    body: JSON.stringify({ ...body, pane: process.env.O_BROS_WOT_PANE, args: commandArguments, cwd: process.cwd(), pid: process.pid })
  })
  return response.json()
}

async function askForDecision(request) {
  let payload
  try {
    payload = await post(request.route, request.commandArguments, request.body)
  } catch {
    stop(request.blockedMessage(request.unreachableAction, 'O-BROS could not be reached to ask the user.'))
  }
  if (!payload.ok) {
    stop(`ERROR: ${payload.message}`)
  }
  const decision = payload.result
  if (!decision.allowed) {
    stop(request.blockedMessage(decision.action, decision.reason))
  }
  return decision
}

function runGuard(main) {
  main().catch((error) => stop(`ERROR: ${error && error.message ? error.message : String(error)}`))
}

module.exports = { askForDecision, isConnected, post, runGuard, runProgram, stop, wasCutByWindows }
