'use strict'

const { spawnSync } = require('node:child_process')
const { askForDecision, isConnected, post, runGuard, runProgram, stop, wasCutByWindows } = require('./guard-common.cjs')

const CHECKED_WORDS = ['commit', 'commit-tree', 'update-ref', 'push', 'branch', 'checkout', 'switch', 'worktree', 'merge', 'cherry-pick', 'revert', 'rebase', 'am', 'pull', 'stash', 'send-pack']
const COMMON_READ_COMMANDS = ['status', 'diff', 'log', 'show', 'add', 'rev-parse', 'ls-files', 'config', 'blame', 'grep', 'remote', 'fetch']
const GLOBAL_OPTIONS_WITH_VALUE = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env', '--attr-source']
const ALIAS_SHELL_MARK = '!'

function subcommandIndexOf(args) {
  let index = 0
  while (index < args.length && args[index].startsWith('-')) {
    index += GLOBAL_OPTIONS_WITH_VALUE.includes(args[index]) ? 2 : 1
  }
  return index
}

function aliasValueOf(realGit, globalArguments, word) {
  const environment = { ...process.env }
  delete environment.ELECTRON_RUN_AS_NODE
  const result = spawnSync(realGit, [...globalArguments, 'config', '--get', `alias.${word}`], { encoding: 'utf8', env: environment, windowsHide: true })
  return (result.stdout || '').trim()
}

function withAliasExpanded(args) {
  const realGit = process.env.O_BROS_REAL_GIT
  const seenWords = new Set()
  let expanded = args
  while (realGit) {
    const index = subcommandIndexOf(expanded)
    const word = expanded[index]
    if (CHECKED_WORDS.includes(word)) {
      return expanded
    }
    if (word === undefined || COMMON_READ_COMMANDS.includes(word) || seenWords.has(word)) {
      return args
    }
    seenWords.add(word)
    const value = aliasValueOf(realGit, expanded.slice(0, index), word)
    if (value === '') {
      return args
    }
    const isShellAlias = value.startsWith(ALIAS_SHELL_MARK)
    const words = (isShellAlias ? value.slice(ALIAS_SHELL_MARK.length) : value).split(' ').filter((part) => part !== '')
    const aliasedCommand = isShellAlias && words[0] === 'git' ? words.slice(1) : words
    expanded = [...expanded.slice(0, index), ...aliasedCommand, ...expanded.slice(index + 1)]
    if (isShellAlias) {
      return aliasedCommand.some((part) => CHECKED_WORDS.includes(part)) ? expanded : args
    }
  }
  return args
}

const gitArguments = withAliasExpanded(process.argv.slice(2))

function runRealGit(finalArguments, extraEnvironment) {
  const realGit = process.env.O_BROS_REAL_GIT
  if (!realGit) {
    stop('ERROR: O-BROS could not find the real git program on this computer.')
  }
  return runProgram('git', realGit, finalArguments, extraEnvironment)
}

function blockedMessage(action, reason) {
  return [
    `GIT_BLOCKED: O-BROS did not let this agent ${action}. ${reason}`,
    'Do not try again in another way (no other git program, script or alias).',
    'Tell the user what you wanted to do and ask them. Only run it again after the user says yes.'
  ].join('\n')
}

async function main() {
  if (wasCutByWindows()) {
    stop(
      'ERROR: Windows cut this git command at its first line break, so O-BROS did not run it. ' +
        'Put the message in a file and use git commit -F <file>, use one -m for each paragraph, or run it from Git Bash.'
    )
  }
  const needsCheck = gitArguments.some((argument) => CHECKED_WORDS.includes(argument))
  if (!needsCheck || !isConnected()) {
    process.exit(runRealGit(gitArguments, {}))
  }
  const decision = await askForDecision({ route: '/git-check', commandArguments: gitArguments, body: {}, blockedMessage, unreachableAction: 'run this git command' })
  const status = runRealGit(decision.arguments, decision.environment)
  if (status === 0 && decision.cleanAfterCommit) {
    await post('/after-commit', gitArguments, { identity: decision.identity }).catch(() => undefined)
  }
  process.exit(status)
}

runGuard(main)
