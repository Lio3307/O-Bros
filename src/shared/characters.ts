export function isDigit(character: string): boolean {
  return character >= '0' && character <= '9'
}

export function isLetter(character: string): boolean {
  return character.toLowerCase() !== character.toUpperCase()
}

export function isPlainLetterOrDigit(character: string): boolean {
  return (character >= 'a' && character <= 'z') || isDigit(character)
}
