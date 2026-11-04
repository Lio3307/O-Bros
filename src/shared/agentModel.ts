const MODEL_FLAGS = ['-m', '--model']
const MODEL_FLAG_WITH_VALUE = '--model='
const CONFIG_FLAG = '-c'
const CONFIG_FLAG_LONG = '--config'
const MODEL_KEY = 'model'
const QUOTES = ['"', "'"]

function withoutQuotes(value: string): string {
  const trimmed = value.trim()
  const quote = QUOTES.find((candidate) => trimmed.startsWith(candidate))
  if (quote === undefined) {
    const commentAt = trimmed.indexOf('#')
    return (commentAt === -1 ? trimmed : trimmed.slice(0, commentAt)).trim()
  }
  const closingAt = trimmed.indexOf(quote, 1)
  return closingAt === -1 ? trimmed.slice(1) : trimmed.slice(1, closingAt)
}

function modelOfSetting(setting: string): string | null {
  const equalsAt = setting.indexOf('=')
  if (equalsAt === -1 || setting.slice(0, equalsAt).trim() !== MODEL_KEY) {
    return null
  }
  const value = withoutQuotes(setting.slice(equalsAt + 1))
  return value === '' ? null : value
}

export function modelFromArguments(args: string[]): string | null {
  let found: string | null = null
  args.forEach((argument, index) => {
    const next = args[index + 1]
    if (MODEL_FLAGS.includes(argument) && next !== undefined) {
      found = withoutQuotes(next)
    } else if (argument.startsWith(MODEL_FLAG_WITH_VALUE)) {
      found = withoutQuotes(argument.slice(MODEL_FLAG_WITH_VALUE.length))
    } else if ((argument === CONFIG_FLAG || argument === CONFIG_FLAG_LONG) && next !== undefined) {
      found = modelOfSetting(withoutQuotes(next)) ?? found
    }
  })
  return found === '' ? null : found
}

export function modelFromCodexConfig(text: string): string | null {
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.startsWith('[')) {
      return null
    }
    const model = trimmed.startsWith('#') ? null : modelOfSetting(trimmed)
    if (model !== null) {
      return model
    }
  }
  return null
}
