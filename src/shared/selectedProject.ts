import { closestProject } from './closestProject'
import { comparablePath, isPathInside } from './paths'
import type { ProjectRoot } from './types'

function isListed(path: string, roots: ProjectRoot[]): boolean {
  const wanted = comparablePath(path, true)
  return roots.some((root) => [root, ...root.folders].some((place) => comparablePath(place.path, true) === wanted))
}

export function selectionThatStillExists(selectedPath: string | null, roots: ProjectRoot[]): string | null {
  if (selectedPath === null) {
    return roots[0]?.path ?? null
  }
  const isInsideAProject = roots.some((root) => isPathInside(selectedPath, root.path))
  if (!isInsideAProject || isListed(selectedPath, roots)) {
    return selectedPath
  }
  return closestProject(selectedPath, roots)?.path ?? selectedPath
}
