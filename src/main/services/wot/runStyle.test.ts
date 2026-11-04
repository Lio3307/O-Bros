import { describe, expect, it } from 'vitest'
import { shortCommand } from './runStyle'

describe('shortCommand', () => {
  it('shows only what runs inside a shell wrapper, with single backslashes', () => {
    const label = '"C:\\\\WINDOWS\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe" -Command "Get-Content C:\\\\Users\\\\me\\\\SKILL.md"'
    expect(shortCommand(label)).toBe('Get-Content C:\\Users\\me\\SKILL.md')
    expect(shortCommand('bash -lc "ls -la src"')).toBe('ls -la src')
  })

  it('keeps other commands and tool names as they are, on one line and shortened', () => {
    expect(shortCommand('Read')).toBe('Read')
    expect(shortCommand('git status --short')).toBe('git status --short')
    expect(shortCommand(`echo ${'x'.repeat(300)}`)).toHaveLength(160)
    expect(shortCommand('a\nb')).toBe('a b')
  })
})
