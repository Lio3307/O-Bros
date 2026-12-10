import { describe, expect, it } from 'vitest'
import { withoutOptionalLocks } from './gitRunner'

describe('withoutOptionalLocks', () => {
  it('keeps the environment and tells git not to take locks it does not need', () => {
    const environment = withoutOptionalLocks({ PATH: 'C:\\bin', GIT_TERMINAL_PROMPT: '0' })
    expect(environment).toEqual({ PATH: 'C:\\bin', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' })
  })

  it('wins over a value the caller passes', () => {
    expect(withoutOptionalLocks({ GIT_OPTIONAL_LOCKS: '1' }).GIT_OPTIONAL_LOCKS).toBe('0')
  })
})
