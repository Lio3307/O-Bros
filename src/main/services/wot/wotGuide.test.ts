import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const WOT_FOLDER = join(__dirname, '..', '..', '..', '..', 'resources', 'wot')
const FIRST_NON_ASCII_CODE = 128

function runWot(...args: string[]): string {
  return execFileSync(process.execPath, [join(WOT_FOLDER, 'wot-cli.cjs'), ...args], { encoding: 'utf8' })
}

function hasOnlyAscii(text: string): boolean {
  return [...text].every((character) => character.charCodeAt(0) < FIRST_NON_ASCII_CODE)
}

describe('wot guide', () => {
  it('prints the guide that ships next to the command, without needing O-BROS', () => {
    const printed = runWot('guide')
    expect(printed).toContain(readFileSync(join(WOT_FOLDER, 'GUIDE.md'), 'utf8').trimEnd())
    expect(printed).toContain(`also saved at ${join(WOT_FOLDER, 'GUIDE.md')}`)
    expect(printed).toContain('wot spawn <agent> --name')
    expect(runWot('help')).toContain('wot guide')
  })

  it('keeps the guide plain ASCII, so a shell with an old code page cannot garble it', () => {
    expect(hasOnlyAscii(readFileSync(join(WOT_FOLDER, 'GUIDE.md'), 'utf8'))).toBe(true)
  })

  it('tells agents in the skill to read the guide, with a basic flow for an O-BROS without it', () => {
    const skill = readFileSync(join(WOT_FOLDER, 'SKILL.md'), 'utf8')
    expect(skill).toContain('Run `wot guide`')
    expect(skill).toContain('Unknown command')
  })
})
