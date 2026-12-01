const GLOBAL_OPTIONS_WITH_VALUE = ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path', '--config-env', '--attr-source']
const BRANCH_DELETE_FLAGS = ['-d', '-D', '--delete']
const BRANCH_MOVE_FLAGS = ['-m', '-M', '--move', '-c', '-C', '--copy']
const BRANCH_LISTING_FLAGS = [
  '-l',
  '--list',
  '--show-current',
  '-a',
  '--all',
  '-r',
  '--remotes',
  '--contains',
  '--no-contains',
  '--merged',
  '--no-merged',
  '--points-at',
  '-u',
  '--set-upstream-to',
  '--unset-upstream',
  '--edit-description'
]
const BRANCH_OPTIONS_WITH_VALUE = ['--format', '--sort']
const BRANCH_LETTERS_WITH_VALUE = ['u']
const CHECKOUT_CREATE_FLAGS = ['-b', '-B', '--orphan', '-t', '--track']
const SWITCH_CREATE_FLAGS = ['-c', '-C', '--create', '--force-create', '--orphan', '-t', '--track']
const WORKTREE_ACTIONS: Record<string, string> = { add: 'create a worktree', remove: 'remove a worktree', move: 'move a worktree' }
const LONG_OPTION_MARK = '--'

export function optionName(argument: string): string {
  const equalsIndex = argument.indexOf('=')
  return equalsIndex === -1 ? argument : argument.slice(0, equalsIndex)
}

export function hasAnyFlag(argumentsAfter: string[], flags: string[]): boolean {
  return argumentsAfter.some((argument) => flags.includes(optionName(argument)))
}

export function hasShortFlag(argumentsAfter: string[], letters: string[], lettersWithValue: string[]): boolean {
  return argumentsAfter.some((argument) => {
    if (!argument.startsWith('-') || argument.startsWith(LONG_OPTION_MARK)) {
      return false
    }
    for (const letter of argument.slice(1)) {
      if (letters.includes(letter)) {
        return true
      }
      if (lettersWithValue.includes(letter)) {
        return false
      }
    }
    return false
  })
}

function isShortenedOption(argument: string, longFlag: string): boolean {
  const name = optionName(argument)
  return name.startsWith(LONG_OPTION_MARK) && name.length > LONG_OPTION_MARK.length && longFlag.startsWith(name)
}

function usesFlag(argumentsAfter: string[], flags: string[], lettersWithValue: string[] = []): boolean {
  const endOfOptions = argumentsAfter.indexOf(LONG_OPTION_MARK)
  const options = endOfOptions === -1 ? argumentsAfter : argumentsAfter.slice(0, endOfOptions)
  const longFlags = flags.filter((flag) => flag.startsWith(LONG_OPTION_MARK))
  const letters = flags.filter((flag) => !longFlags.includes(flag)).map((flag) => flag.charAt(1))
  return hasShortFlag(options, letters, lettersWithValue) || options.some((option) => longFlags.some((flag) => isShortenedOption(option, flag)))
}

function subcommandIndex(gitArguments: string[]): number {
  let index = 0
  while (index < gitArguments.length && gitArguments[index].startsWith('-')) {
    const isSeparateValue = GLOBAL_OPTIONS_WITH_VALUE.includes(gitArguments[index])
    index += isSeparateValue ? 2 : 1
  }
  return index
}

function branchAction(argumentsAfter: string[]): string | null {
  if (usesFlag(argumentsAfter, BRANCH_DELETE_FLAGS, BRANCH_LETTERS_WITH_VALUE)) {
    return 'delete a branch'
  }
  if (usesFlag(argumentsAfter, BRANCH_MOVE_FLAGS, BRANCH_LETTERS_WITH_VALUE)) {
    return 'rename or copy a branch'
  }
  if (hasAnyFlag(argumentsAfter, BRANCH_LISTING_FLAGS)) {
    return null
  }
  const createsBranch = argumentsAfter.some(
    (argument, index) => !argument.startsWith('-') && !BRANCH_OPTIONS_WITH_VALUE.includes(argumentsAfter[index - 1])
  )
  return createsBranch ? 'create a branch' : null
}

export function gitGlobalArguments(gitArguments: string[]): string[] {
  return gitArguments.slice(0, subcommandIndex(gitArguments))
}

export function guardedGitAction(gitArguments: string[]): string | null {
  const index = subcommandIndex(gitArguments)
  const subcommand = gitArguments[index]
  const argumentsAfter = gitArguments.slice(index + 1)

  if (subcommand === 'commit' || subcommand === 'commit-tree') {
    return 'commit'
  }
  if (subcommand === 'update-ref') {
    return 'change a branch directly'
  }
  if (subcommand === 'push' || subcommand === 'send-pack') {
    return 'push'
  }
  if (subcommand === 'branch') {
    return branchAction(argumentsAfter)
  }
  if (subcommand === 'checkout' && usesFlag(argumentsAfter, CHECKOUT_CREATE_FLAGS)) {
    return 'create a branch'
  }
  if (subcommand === 'switch' && usesFlag(argumentsAfter, SWITCH_CREATE_FLAGS)) {
    return 'create a branch'
  }
  if (subcommand === 'stash' && argumentsAfter[0] === 'branch') {
    return 'create a branch'
  }
  if (subcommand === 'worktree') {
    return (WORKTREE_ACTIONS[argumentsAfter[0]] as string | undefined) ?? null
  }
  return null
}

const COMMIT_CREATING_COMMANDS = ['commit', 'merge', 'cherry-pick', 'revert', 'rebase', 'am', 'pull']
const SINGLE_COMMIT_COMMANDS = ['commit', 'merge', 'revert']
const AUTHOR_OPTION = '--author'
const SHORTEST_AUTHOR_OPTION = '--au'

export function gitSubcommand(gitArguments: string[]): string | null {
  return gitArguments[subcommandIndex(gitArguments)] ?? null
}

export function createsCommits(gitArguments: string[]): boolean {
  return COMMIT_CREATING_COMMANDS.includes(gitSubcommand(gitArguments) ?? '')
}

export function makesOneNewCommit(gitArguments: string[]): boolean {
  return SINGLE_COMMIT_COMMANDS.includes(gitSubcommand(gitArguments) ?? '')
}

function isAuthorOption(argument: string): boolean {
  return argument.startsWith(SHORTEST_AUTHOR_OPTION) && isShortenedOption(argument, AUTHOR_OPTION)
}

export function withoutAuthorOption(gitArguments: string[]): string[] {
  const index = subcommandIndex(gitArguments)
  const kept = gitArguments.slice(0, index + 1)
  let position = index + 1
  while (position < gitArguments.length) {
    const argument = gitArguments[position]
    if (isAuthorOption(argument) && !argument.includes('=')) {
      position += 2
      continue
    }
    if (!isAuthorOption(argument)) {
      kept.push(argument)
    }
    position += 1
  }
  return kept
}

export function namesAfterSubcommand(gitArguments: string[]): string[] {
  return gitArguments.slice(subcommandIndex(gitArguments) + 1).filter((argument) => !argument.startsWith('-'))
}
