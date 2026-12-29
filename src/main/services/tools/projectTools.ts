import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { isRecord } from '../../../shared/isRecord'
import { isInsideDirectory } from '../../pathGuard'
import { loadSettings } from '../../settings'
import { isFolderTrusted } from '../folderTrust'

export type ProjectToolName = 'eslint' | 'oxlint' | 'prettier' | 'oxfmt'

export interface ProjectTool {
  name: ProjectToolName
  scriptPath: string
  folder: string
}

export interface ProjectTools {
  tools: ProjectTool[]
  folderToTrust: string | null
}

export const LINTERS: ProjectToolName[] = ['eslint', 'oxlint']
export const FORMATTERS: ProjectToolName[] = ['prettier', 'oxfmt']

const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies']

async function readPackageFile(folder: string): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(join(folder, 'package.json'), 'utf8'))
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

async function usesTool(folder: string, name: ProjectToolName): Promise<boolean> {
  const packageFile = await readPackageFile(folder)
  return DEPENDENCY_FIELDS.some((field) => {
    const dependencies = packageFile?.[field]
    return isRecord(dependencies) && name in dependencies
  })
}

async function installedScript(folder: string, name: ProjectToolName): Promise<string | null> {
  const packageFolder = join(folder, 'node_modules', name)
  const bin = (await readPackageFile(packageFolder))?.bin
  const script = isRecord(bin) ? bin[name] : bin
  return typeof script === 'string' ? join(packageFolder, script) : null
}

function foldersUpTo(startFolder: string, lastFolder: string): string[] {
  const folders: string[] = []
  let folder = resolve(startFolder)
  while (isInsideDirectory(folder, lastFolder)) {
    folders.push(folder)
    const parent = dirname(folder)
    if (parent === folder) {
      break
    }
    folder = parent
  }
  return folders
}

async function findTool(name: ProjectToolName, folders: string[]): Promise<ProjectTool | null> {
  for (const [index, folder] of folders.entries()) {
    if (!(await usesTool(folder, name))) {
      continue
    }
    for (const installFolder of folders.slice(index)) {
      const scriptPath = await installedScript(installFolder, name)
      if (scriptPath !== null) {
        return { name, scriptPath, folder }
      }
    }
  }
  return null
}

async function findTools(names: ProjectToolName[], folders: string[]): Promise<ProjectTool[]> {
  const found = await Promise.all(names.map((name) => findTool(name, folders)))
  return found.filter((tool) => tool !== null)
}

async function outermostProjectRoot(filePath: string): Promise<string> {
  const roots = (await loadSettings()).projectRoots.filter((root) => isInsideDirectory(filePath, root))
  return roots.sort((first, second) => first.length - second.length)[0] ?? dirname(filePath)
}

export async function projectToolsFor(filePath: string, names: ProjectToolName[]): Promise<ProjectTools> {
  const found = await findTools(names, foldersUpTo(dirname(filePath), await outermostProjectRoot(filePath)))
  const trusted = await Promise.all(found.map((tool) => isFolderTrusted(tool.folder)))
  const tools = found.filter((_tool, index) => trusted[index])
  return { tools, folderToTrust: tools.length === 0 ? (found[0]?.folder ?? null) : null }
}

export async function projectToolNamesIn(folder: string): Promise<string[]> {
  return (await findTools([...LINTERS, ...FORMATTERS], [folder])).map((tool) => tool.name)
}
