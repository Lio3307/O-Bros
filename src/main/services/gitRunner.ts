import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { pathExists } from './fileSystem'
import { assertGitIsAllowed } from './folderTrust'

const execFileAsync = promisify(execFile)
const MAX_GIT_OUTPUT_BYTES = 10 * 1024 * 1024

export interface GitRunOptions {
  timeout?: number
  env?: NodeJS.ProcessEnv
}

export function withoutOptionalLocks(environment: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return { ...environment, GIT_OPTIONAL_LOCKS: '0' }
}

export async function runGit(cwd: string, args: string[], options: GitRunOptions = {}): Promise<string> {
  await assertGitIsAllowed(cwd)
  const { stdout } = await execFileAsync('git', args, { cwd, maxBuffer: MAX_GIT_OUTPUT_BYTES, ...options, env: withoutOptionalLocks(options.env) })
  return stdout
}

export function isGitRepository(folderPath: string): Promise<boolean> {
  return pathExists(join(folderPath, '.git'))
}
