import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import type { FormatRequest, FormatResult, LintDiagnostic, LintRequest, LintResult } from '../../../shared/types'
import { assertInsideProjectRoots } from '../../pathGuard'
import { errorMessageOf } from '../../../shared/errorText'
import { parseEslintReport } from './eslintParser'
import { parseOxlintReport } from './oxlintParser'
import { FORMATTERS, LINTERS, projectToolsFor, type ProjectTool } from './projectTools'
import { LINT_TEMP_PREFIX } from '../storage/leftoverTempFolders'
import { runProjectTool } from './toolRunner'
import { pathExists } from '../fileSystem'

const OXLINT_CONFIG_FILE = '.oxlintrc.json'
const MAX_FAILURE_TEXT_LENGTH = 300

function failureText(stderr: string, stdout: string): string {
  const text = (stderr.trim() || stdout.trim()).slice(0, MAX_FAILURE_TEXT_LENGTH)
  return text === '' ? 'The tool stopped without a message.' : text
}

async function lintWithEslint(tool: ProjectTool, { filePath, content }: LintRequest): Promise<LintDiagnostic[]> {
  const output = await runProjectTool(tool, { args: ['--format=json', '--stdin', `--stdin-filename=${filePath}`], stdin: content })
  if (!output.stdout.trim().startsWith('[')) {
    throw new Error(failureText(output.stderr, output.stdout))
  }
  return parseEslintReport(output.stdout)
}

async function lintWithOxlint(tool: ProjectTool, { filePath, content }: LintRequest): Promise<LintDiagnostic[]> {
  const temporaryDirectory = await mkdtemp(join(tmpdir(), LINT_TEMP_PREFIX))
  try {
    const temporaryFile = join(temporaryDirectory, basename(filePath))
    await writeFile(temporaryFile, content, 'utf8')
    const configPath = join(tool.folder, OXLINT_CONFIG_FILE)
    const configArgs = (await pathExists(configPath)) ? ['-c', configPath] : []
    const output = await runProjectTool(tool, { args: ['--format=json', ...configArgs, temporaryFile] })
    if (!output.stdout.trim().startsWith('{')) {
      throw new Error(failureText(output.stderr, output.stdout))
    }
    return parseOxlintReport(output.stdout)
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true })
  }
}

export async function lintContent(request: LintRequest): Promise<LintResult> {
  await assertInsideProjectRoots(request.filePath)
  try {
    const { tools } = await projectToolsFor(request.filePath, LINTERS)
    const perTool = await Promise.all(tools.map((tool) => (tool.name === 'eslint' ? lintWithEslint(tool, request) : lintWithOxlint(tool, request))))
    return { diagnostics: perTool.flat(), errorMessage: null }
  } catch (error) {
    return { diagnostics: [], errorMessage: errorMessageOf(error) }
  }
}

export async function formatContent(request: FormatRequest): Promise<FormatResult> {
  await assertInsideProjectRoots(request.filePath)
  const { tools, folderToTrust } = await projectToolsFor(request.filePath, FORMATTERS)
  const [tool] = tools
  if (tool === undefined) {
    return { hasFormatter: false, folderToTrust, formatted: null, errorMessage: null }
  }
  try {
    const output = await runProjectTool(tool, { args: [`--stdin-filepath=${request.filePath}`], stdin: request.content })
    if (output.exitCode !== 0) {
      return { hasFormatter: true, folderToTrust: null, formatted: null, errorMessage: failureText(output.stderr, output.stdout) }
    }
    return { hasFormatter: true, folderToTrust: null, formatted: output.stdout, errorMessage: null }
  } catch (error) {
    return { hasFormatter: true, folderToTrust: null, formatted: null, errorMessage: errorMessageOf(error) }
  }
}
