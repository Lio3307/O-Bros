export function errorMessageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function errorStackOf(error: unknown): string {
  return error instanceof Error ? (error.stack ?? error.message) : String(error)
}
