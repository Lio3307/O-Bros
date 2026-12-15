import { resolve } from 'node:path'
import { comparablePath, isPathInside } from '../shared/paths'
import { IS_PATH_CASE_INSENSITIVE } from './services/fileSystem'
import { loadSettings } from './settings'

export function isInsideDirectory(targetPath: string, directoryPath: string): boolean {
  return isPathInside(comparablePath(resolve(targetPath), IS_PATH_CASE_INSENSITIVE), comparablePath(resolve(directoryPath), IS_PATH_CASE_INSENSITIVE))
}

export async function assertInsideProjectRoots(targetPath: string): Promise<void> {
  const { projectRoots } = await loadSettings()
  const isAllowed = projectRoots.some((rootPath) => isInsideDirectory(targetPath, rootPath))
  if (!isAllowed) {
    throw new Error(`Path is outside the opened project folders: ${targetPath}`)
  }
}
