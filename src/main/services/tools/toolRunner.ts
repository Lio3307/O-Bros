import { spawn } from 'node:child_process'
import type { ProjectTool } from './projectTools'

export interface ToolRun {
  args: string[]
  stdin?: string
}

export interface ToolOutput {
  stdout: string
  stderr: string
  exitCode: number
}

const TOOL_TIMEOUT_MS = 30_000

export function runProjectTool(tool: ProjectTool, run: ToolRun): Promise<ToolOutput> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [tool.scriptPath, ...run.args], {
      cwd: tool.folder,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      windowsHide: true
    })

    const outputChunks: Buffer[] = []
    const errorChunks: Buffer[] = []
    const timeout = setTimeout(() => {
      child.kill()
      reject(new Error(`${tool.name} took longer than ${TOOL_TIMEOUT_MS / 1000} seconds and was stopped.`))
    }, TOOL_TIMEOUT_MS)

    child.stdout.on('data', (chunk: Buffer) => outputChunks.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => errorChunks.push(chunk))
    child.on('error', (error) => {
      clearTimeout(timeout)
      reject(error)
    })
    child.on('close', (exitCode) => {
      clearTimeout(timeout)
      resolve({
        stdout: Buffer.concat(outputChunks).toString('utf8'),
        stderr: Buffer.concat(errorChunks).toString('utf8'),
        exitCode: exitCode ?? 1
      })
    })

    child.stdin.on('error', () => undefined)
    if (run.stdin !== undefined) {
      child.stdin.write(run.stdin)
    }
    child.stdin.end()
  })
}
