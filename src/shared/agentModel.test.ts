import { describe, expect, it } from 'vitest'
import { modelFromArguments, modelFromCodexConfig } from './agentModel'

describe('modelFromArguments', () => {
  it('reads the model from -m, --model, --model= and -c model=', () => {
    expect(modelFromArguments(['exec', '-m', 'gpt-5.5'])).toBe('gpt-5.5')
    expect(modelFromArguments(['--model', 'sonnet'])).toBe('sonnet')
    expect(modelFromArguments(['--model=opus'])).toBe('opus')
    expect(modelFromArguments(['-c', 'model="o4-mini"'])).toBe('o4-mini')
  })

  it('ignores other settings and missing values', () => {
    expect(modelFromArguments(['-c', 'model_provider="openai"'])).toBeNull()
    expect(modelFromArguments(['-c', 'sandbox_mode=read-only', '-m'])).toBeNull()
    expect(modelFromArguments([])).toBeNull()
  })
})

describe('modelFromCodexConfig', () => {
  it('reads the top-level model and stops at the first table', () => {
    expect(modelFromCodexConfig('# comment\nmodel_provider = "x"\nmodel = "gpt-5.5" # mine\n[profiles.fast]\nmodel = "other"')).toBe('gpt-5.5')
    expect(modelFromCodexConfig("model = 'gpt-5'\r\n")).toBe('gpt-5')
  })

  it('gives null when the model is only set inside a table, or not at all', () => {
    expect(modelFromCodexConfig('[profiles.fast]\nmodel = "other"')).toBeNull()
    expect(modelFromCodexConfig('approval_policy = "never"')).toBeNull()
  })
})
