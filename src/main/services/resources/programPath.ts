const PATH_SEPARATORS = ['\\', '/']

export function pathSegments(path: string): string[] {
  let segments = [path]
  for (const separator of PATH_SEPARATORS) {
    segments = segments.flatMap((segment) => segment.split(separator))
  }
  return segments.filter((segment) => segment !== '')
}

export function withoutExtension(name: string, extensions: string[]): string {
  const extension = extensions.find((candidate) => name.toLowerCase().endsWith(candidate))
  return extension === undefined ? name : name.slice(0, name.length - extension.length)
}
