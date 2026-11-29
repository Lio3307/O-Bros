import { closestProject } from '../../../shared/closestProject'
import { comparablePath, isPathInside } from '../../../shared/paths'
import { useProjectsStore } from '../../state/projectsStore'
import type { WorkspaceTab } from '../../state/workspaceStore'

export function tabLocation(tab: WorkspaceTab): string | null {
  return tab.kind === 'file' ? tab.path : tab.cwd
}

export function isLocationInProject(location: string | null, projectPath: string | null): boolean {
  if (projectPath === null || location === null) {
    return true
  }
  if (!isPathInside(location, projectPath)) {
    return false
  }
  const closest = closestProject(location, useProjectsStore.getState().roots)
  return closest === null || closest.path.length <= projectPath.length
}

export function belongsToProject(tab: WorkspaceTab, projectPath: string | null): boolean {
  return isLocationInProject(tabLocation(tab), projectPath)
}

export function tabsOfProject(tabs: WorkspaceTab[], projectPath: string | null): WorkspaceTab[] {
  return tabs.filter((tab) => belongsToProject(tab, projectPath))
}

export function neighbourTabId(remainingTabs: WorkspaceTab[], closedIndex: number, projectPath: string | null): string | null {
  const after = remainingTabs.slice(closedIndex)
  const before = remainingTabs.slice(0, closedIndex).reverse()
  const neighbour = [...after, ...before].find((tab) => belongsToProject(tab, projectPath))
  return neighbour?.id ?? null
}

function livesRightIn(tab: WorkspaceTab, projectPath: string | null): boolean {
  if (projectPath === null || tab.kind === 'file' || tab.cwd === null) {
    return true
  }
  return comparablePath(tab.cwd, true) === comparablePath(projectPath, true)
}

export function settledActiveTabId(
  tabs: WorkspaceTab[],
  activeTabId: string | null,
  projectPath: string | null,
  preferredTabId: string | null
): string | null {
  const projectTabs = tabsOfProject(tabs, projectPath)
  if (projectTabs.some((tab) => tab.id === activeTabId)) {
    return activeTabId
  }
  const ownTabs = projectTabs.filter((tab) => livesRightIn(tab, projectPath))
  const preferred = ownTabs.find((tab) => tab.id === preferredTabId)
  return (preferred ?? ownTabs[0])?.id ?? null
}
