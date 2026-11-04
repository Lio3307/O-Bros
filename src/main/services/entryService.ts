import { shell } from 'electron'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { findEntryNameProblem } from '../../shared/entryName'
import { isPathInside } from '../../shared/paths'
import type { CreateEntryRequest, MoveEntryRequest, RenameEntryRequest } from '../../shared/types'
import { assertInsideProjectRoots } from '../pathGuard'
import { loadSettings } from '../settings'
import { isFolder, pathExists } from './fileSystem'

const INVALID_NAME_MESSAGE = 'That name is not allowed.'
const OTHER_DRIVE_MESSAGE = 'O-BROS can only move a folder to a place on the same drive. Use your file explorer to move it to another drive.'
const INTO_ITSELF_MESSAGE = 'A folder cannot be moved into itself.'
const NOT_A_FOLDER_MESSAGE = 'You can only move it into a folder.'
const PROJECT_ROOT_MESSAGE = 'A project folder itself cannot be changed here. Remove it from Settings instead.'

function assertValidName(name: string): void {
  if (findEntryNameProblem(name) !== null) {
    throw new Error(INVALID_NAME_MESSAGE)
  }
}

async function assertNotProjectRoot(targetPath: string): Promise<void> {
  const { projectRoots } = await loadSettings()
  if (projectRoots.some((rootPath) => resolve(rootPath) === resolve(targetPath))) {
    throw new Error(PROJECT_ROOT_MESSAGE)
  }
}

function alreadyExistsError(): Error {
  const error: NodeJS.ErrnoException = new Error('EEXIST: that name is already used')
  error.code = 'EEXIST'
  return error
}

export async function createEntry(request: CreateEntryRequest): Promise<string> {
  await assertInsideProjectRoots(request.parentPath)
  assertValidName(request.name)

  const targetPath = join(request.parentPath, request.name)
  if (await pathExists(targetPath)) {
    throw alreadyExistsError()
  }
  if (request.kind === 'folder') {
    await mkdir(targetPath)
  } else {
    await writeFile(targetPath, '', { flag: 'wx' })
  }
  return targetPath
}

export async function renameEntry(request: RenameEntryRequest): Promise<string> {
  await assertInsideProjectRoots(request.path)
  await assertNotProjectRoot(request.path)
  assertValidName(request.newName)

  const targetPath = join(dirname(request.path), request.newName)
  if (await pathExists(targetPath)) {
    throw alreadyExistsError()
  }
  await rename(request.path, targetPath)
  return targetPath
}

export async function moveEntryToTrash(targetPath: string): Promise<void> {
  await assertInsideProjectRoots(targetPath)
  await assertNotProjectRoot(targetPath)
  await shell.trashItem(targetPath)
}

async function assertCanMove(request: MoveEntryRequest): Promise<void> {
  await assertInsideProjectRoots(request.path)
  await assertInsideProjectRoots(request.targetFolder)
  await assertNotProjectRoot(request.path)
  if (isPathInside(request.targetFolder, request.path)) {
    throw new Error(INTO_ITSELF_MESSAGE)
  }
  if (!(await isFolder(request.targetFolder))) {
    throw new Error(NOT_A_FOLDER_MESSAGE)
  }
}

export async function moveEntry(request: MoveEntryRequest): Promise<string> {
  await assertCanMove(request)
  const targetPath = join(request.targetFolder, basename(request.path))
  if (resolve(targetPath) === resolve(request.path)) {
    return targetPath
  }
  if (await pathExists(targetPath)) {
    throw alreadyExistsError()
  }
  try {
    await rename(request.path, targetPath)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EXDEV') {
      throw new Error(OTHER_DRIVE_MESSAGE)
    }
    throw error
  }
  return targetPath
}
