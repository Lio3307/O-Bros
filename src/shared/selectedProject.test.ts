import { describe, expect, it } from 'vitest'
import { selectionThatStillExists } from './selectedProject'
import type { ProjectRoot } from './types'

const ROOT: ProjectRoot = {
  name: 'Repo',
  path: 'E:/Repo',
  branch: null,
  isMissing: false,
  folders: [{ name: 'app', path: 'E:/Repo/app', branch: 'main' }]
}

describe('selectionThatStillExists', () => {
  it('keeps a project or folder that is still listed', () => {
    expect(selectionThatStillExists('E:/Repo', [ROOT])).toBe('E:/Repo')
    expect(selectionThatStillExists('E:/Repo/app', [ROOT])).toBe('E:/Repo/app')
    expect(selectionThatStillExists('e:/repo/APP', [ROOT])).toBe('e:/repo/APP')
  })

  it('goes to the project when the selected folder was renamed, moved or deleted', () => {
    expect(selectionThatStillExists('E:/Repo/old-name', [ROOT])).toBe('E:/Repo')
  })

  it('leaves a place outside every project alone, and picks the first project when nothing is selected', () => {
    expect(selectionThatStillExists('C:/Users/me', [ROOT])).toBe('C:/Users/me')
    expect(selectionThatStillExists(null, [ROOT])).toBe('E:/Repo')
    expect(selectionThatStillExists(null, [])).toBe(null)
  })
})
