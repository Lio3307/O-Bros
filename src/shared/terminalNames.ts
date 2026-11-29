export const MAX_TERMINAL_NAME_LENGTH = 60

export function isTerminalNumber(name: string): boolean {
  return name !== '' && name.split('').every((character) => character >= '0' && character <= '9')
}

export function nextTerminalNumber(usedNames: string[]): string {
  let number = 1
  while (usedNames.includes(String(number))) {
    number += 1
  }
  return String(number)
}

export function terminalLabel(name: string): string {
  return isTerminalNumber(name) ? `Terminal ${name}` : name
}
