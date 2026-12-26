import type { Dirent } from 'node:fs'
import { access, lstat, mkdir, opendir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export const IS_PATH_CASE_INSENSITIVE = process.platform === 'win32' || process.platform === 'darwin'

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

export async function readDirectoryIfExists(directoryPath: string): Promise<Dirent[]> {
  try {
    return await readdir(directoryPath, { withFileTypes: true })
  } catch (error) {
    if (isMissingFileError(error)) {
      return []
    }
    throw error
  }
}

export async function readTextIfExists(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, 'utf8')
  } catch (error) {
    if (isMissingFileError(error)) {
      return null
    }
    throw error
  }
}

export async function readJsonIfExists<T>(filePath: string): Promise<T | null> {
  const text = await readTextIfExists(filePath)
  if (text === null) {
    return null
  }
  try {
    return JSON.parse(text) as T
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null
    }
    throw error
  }
}

export async function writeJson(filePath: string, value: unknown, indent?: number): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true })
  await writeFile(filePath, JSON.stringify(value, null, indent), 'utf8')
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

export async function fileSizeOrZero(filePath: string): Promise<number> {
  try {
    return (await stat(filePath)).size
  } catch {
    return 0
  }
}

export async function entryExists(path: string): Promise<boolean> {
  try {
    await lstat(path)
    return true
  } catch {
    return false
  }
}

export async function hasEntries(directoryPath: string): Promise<boolean> {
  const directory = await opendir(directoryPath, { bufferSize: 1 }).catch(() => null)
  if (directory === null) {
    return true
  }
  try {
    return (await directory.read()) !== null
  } catch {
    return true
  } finally {
    await directory.close().catch(() => undefined)
  }
}

export async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}
