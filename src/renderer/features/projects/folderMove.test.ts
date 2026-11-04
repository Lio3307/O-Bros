import { describe, expect, it } from 'vitest'
import { canMoveInto } from './folderMove'

describe('canMoveInto', () => {
  it('moves a folder into a sibling or another project', () => {
    expect(canMoveInto('E:/Repo/alpha', 'E:/Repo/beta')).toBe(true)
    expect(canMoveInto('E:/Repo/alpha', 'E:/Other')).toBe(true)
  })

  it('refuses the folder itself, a folder inside it and the folder it is already in', () => {
    expect(canMoveInto('E:/Repo/alpha', 'E:/Repo/alpha')).toBe(false)
    expect(canMoveInto('E:/Repo/alpha', 'E:/Repo/alpha/inner')).toBe(false)
    expect(canMoveInto('E:/Repo/alpha', 'E:/Repo')).toBe(false)
    expect(canMoveInto('E:/Repo/alpha', 'e:/repo')).toBe(false)
  })
})
