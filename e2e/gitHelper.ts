import { execFileSync } from 'node:child_process'

const TEST_SETTINGS = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'init.defaultBranch=main']

export function git(folder: string, ...args: string[]): string {
  return execFileSync('git', [...TEST_SETTINGS, ...args], { cwd: folder, stdio: 'pipe' }).toString().trim()
}
