import { describe, expect, it } from 'vitest'
import { isInsideDirectory } from './pathGuard'

describe('isInsideDirectory', () => {
  it('ignores letter case on Windows, where C:\\ and c:\\ are the same folder', () => {
    expect(isInsideDirectory('c:\\Projects\\app\\a.ts', 'C:\\Projects\\app')).toBe(process.platform === 'win32' || process.platform === 'darwin')
    expect(isInsideDirectory('C:\\Projects\\app-other\\a.ts', 'C:\\Projects\\app')).toBe(false)
    expect(isInsideDirectory('C:\\Projects\\app\\a.ts', 'C:\\Projects\\app')).toBe(true)
  })
})
