import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createSavedList } from './savedList'

let folder = ''
vi.mock('electron', () => ({ app: { getPath: () => folder } }))

const readNumbers = (saved: unknown) => (Array.isArray(saved) ? (saved as number[]) : [])
const openList = () => createSavedList('numbers.json', readNumbers, (items) => items.slice(-3))
const savedText = () => readFile(join(folder, 'numbers.json'), 'utf8')

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'saved-list-'))
})

afterEach(() => rm(folder, { recursive: true, force: true }))

it('adds to what was saved before and keeps only the newest', async () => {
  await writeFile(join(folder, 'numbers.json'), '[1,2,3]')
  const list = openList()
  await Promise.all([list.change((items) => [...items, 4]), list.change((items) => [...items, 5])])
  expect(await list.load()).toEqual([3, 4, 5])
  await vi.waitFor(async () => expect(await savedText()).toBe('[3,4,5]'))
})

it('starts empty when the file is broken', async () => {
  await writeFile(join(folder, 'numbers.json'), 'not json')
  expect(await openList().load()).toEqual([])
})
