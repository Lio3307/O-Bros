export function normalizedText(text: string): string {
  return text.trim().toLowerCase()
}

export function includesAny(text: string, phrases: string[]): boolean {
  const lowered = text.toLowerCase()
  return phrases.some((phrase) => lowered.includes(phrase))
}
