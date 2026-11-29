import { create } from 'zustand'
import { isSameData } from '../../shared/sameData'
import { useWorkspaceStore, type WorkspaceTab } from './workspaceStore'

export function openFilePaths(tabs: WorkspaceTab[]): string[] {
  return tabs.flatMap((tab) => (tab.kind === 'file' ? [tab.path] : []))
}

interface MissingFilesState {
  paths: string[]
  check: () => Promise<void>
}

export const useMissingFilesStore = create<MissingFilesState>()((set, get) => ({
  paths: [],

  check: async () => {
    const filePaths = openFilePaths(useWorkspaceStore.getState().tabs)
    const missing = filePaths.length === 0 ? [] : await window.api.files.missing(filePaths)
    if (!isSameData(missing, get().paths)) {
      set({ paths: missing })
    }
  }
}))

export function isFileMissing(filePath: string): boolean {
  return useMissingFilesStore.getState().paths.includes(filePath)
}
