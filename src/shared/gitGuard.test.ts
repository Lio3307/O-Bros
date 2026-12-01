import { describe, expect, it } from 'vitest'
import { createsCommits, guardedGitAction, makesOneNewCommit, namesAfterSubcommand, withoutAuthorOption } from './gitGuard'

function action(command: string): string | null {
  return guardedGitAction(command.split(' ').filter((part) => part !== ''))
}

describe('guardedGitAction', () => {
  it('guards commits and pushes, also behind global options', () => {
    expect(action('commit -m fix')).toBe('commit')
    expect(action('commit --amend --no-edit')).toBe('commit')
    expect(action('commit-tree abc -m fix')).toBe('commit')
    expect(action('update-ref refs/heads/main abc')).toBe('change a branch directly')
    expect(action('-C ../other -c user.name=x commit -m fix')).toBe('commit')
    expect(action('push origin main')).toBe('push')
    expect(action('--no-pager push')).toBe('push')
  })

  it('guards creating, deleting and renaming branches', () => {
    expect(action('branch feature/login')).toBe('create a branch')
    expect(action('branch -D old')).toBe('delete a branch')
    expect(action('branch -m new-name')).toBe('rename or copy a branch')
    expect(action('checkout -b feature')).toBe('create a branch')
    expect(action('switch -c feature')).toBe('create a branch')
    expect(action('switch --create=feature')).toBe('create a branch')
    expect(action('worktree add ../copy')).toBe('create a worktree')
  })

  it('guards joined and shortened options, and other commands that do the same', () => {
    expect(action('--attr-source HEAD commit -m fix')).toBe('commit')
    expect(action('checkout -bfeature')).toBe('create a branch')
    expect(action('checkout -qb feature')).toBe('create a branch')
    expect(action('checkout --track origin/feature')).toBe('create a branch')
    expect(action('switch -cfeature')).toBe('create a branch')
    expect(action('switch --creat feature')).toBe('create a branch')
    expect(action('switch -t origin/feature')).toBe('create a branch')
    expect(action('branch -qD old')).toBe('delete a branch')
    expect(action('branch --delet old')).toBe('delete a branch')
    expect(action('branch --sort=refname feature')).toBe('create a branch')
    expect(action('branch --format x feature')).toBe('create a branch')
    expect(action('stash branch feature')).toBe('create a branch')
    expect(action('worktree remove ../copy')).toBe('remove a worktree')
    expect(action('worktree move ../copy ../other')).toBe('move a worktree')
    expect(action('send-pack ../remote.git main')).toBe('push')
  })

  it('does not mistake option values and file names for options', () => {
    expect(action('branch -uorigin/dev')).toBeNull()
    expect(action('branch --sort refname')).toBeNull()
    expect(action('branch --merged')).toBeNull()
    expect(action('checkout -- -b')).toBeNull()
    expect(action('stash push -m branch')).toBeNull()
    expect(action('stash list')).toBeNull()
  })

  it('lets reading commands through', () => {
    expect(action('status')).toBeNull()
    expect(action('log --grep push')).toBeNull()
    expect(action('diff HEAD')).toBeNull()
    expect(action('branch')).toBeNull()
    expect(action('branch -a')).toBeNull()
    expect(action('branch --show-current')).toBeNull()
    expect(action('branch --contains HEAD')).toBeNull()
    expect(action('checkout main')).toBeNull()
    expect(action('switch main')).toBeNull()
    expect(action('worktree list')).toBeNull()
    expect(action('')).toBeNull()
  })
})

describe('commit helpers', () => {
  it('knows which commands create commits', () => {
    expect(createsCommits(['merge', 'feature'])).toBe(true)
    expect(createsCommits(['-C', 'x', 'cherry-pick', 'abc'])).toBe(true)
    expect(createsCommits(['status'])).toBe(false)
    expect(makesOneNewCommit(['commit', '-m', 'x'])).toBe(true)
    expect(makesOneNewCommit(['rebase', 'main'])).toBe(false)
  })

  it('removes the author option in both forms', () => {
    expect(withoutAuthorOption(['commit', '--author', 'Bot <b@x>', '-m', 'x'])).toEqual(['commit', '-m', 'x'])
    expect(withoutAuthorOption(['-C', 'dir', 'commit', '--author=Bot <b@x>', '-m', 'x'])).toEqual(['-C', 'dir', 'commit', '-m', 'x'])
    expect(withoutAuthorOption(['commit', '--auth=Bot <b@x>', '--autho', 'Bot <b@x>', '--all'])).toEqual(['commit', '--all'])
  })

  it('lists the names given after the subcommand', () => {
    expect(namesAfterSubcommand(['checkout', '-b', 'claude/fix'])).toEqual(['claude/fix'])
  })
})
