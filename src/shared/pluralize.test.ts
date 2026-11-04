import { describe, expect, it } from 'vitest'
import { pluralize } from './pluralize'

describe('pluralize', () => {
  it('puts the count before the singular or plural word', () => {
    expect(pluralize(1, 'file', 'files')).toBe('1 file')
    expect(pluralize(0, 'file', 'files')).toBe('0 files')
    expect(pluralize(3, 'repository', 'repositories')).toBe('3 repositories')
  })
})
