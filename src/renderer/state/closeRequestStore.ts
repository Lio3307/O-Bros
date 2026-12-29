import { create } from 'zustand'
import type { RunningTask } from '../../shared/types'
import { rememberAgentsBeforeClose } from './agentsBeforeClose'
import { saveSessionNow } from './sessionPersistence'
import { useWorkspaceStore } from './workspaceStore'

const SHOW_CHECK_AFTER_MS = 1000

export interface PendingClose {
  tasks: RunningTask[] | null
  unsavedFileTitles: string[]
}

interface CloseRequestState {
  pending: PendingClose | null
  isStopping: boolean
  begin: () => Promise<void>
  cancel: () => void
  confirm: () => Promise<void>
}

function unsavedFileTitles(): string[] {
  return useWorkspaceStore
    .getState()
    .tabs.filter((tab) => tab.kind === 'file' && tab.isModified)
    .map((tab) => tab.title)
}

let currentCheck: symbol | null = null

export const useCloseRequestStore = create<CloseRequestState>()((set, get) => ({
  pending: null,
  isStopping: false,

  begin: async () => {
    if (currentCheck !== null || get().pending !== null) {
      return
    }
    const check = Symbol('close check')
    currentCheck = check
    const showTimer = setTimeout(() => set({ pending: { tasks: null, unsavedFileTitles: unsavedFileTitles() } }), SHOW_CHECK_AFTER_MS)
    const [tasks] = await Promise.all([window.api.app.listRunningTasks().catch(() => []), rememberAgentsBeforeClose()])
    clearTimeout(showTimer)
    if (currentCheck !== check) {
      return
    }
    currentCheck = null
    const unsavedTitles = unsavedFileTitles()
    if (tasks.length === 0 && unsavedTitles.length === 0) {
      await get().confirm()
      return
    }
    set({ pending: { tasks, unsavedFileTitles: unsavedTitles } })
  },

  cancel: () => {
    currentCheck = null
    set({ pending: null, isStopping: false })
  },

  confirm: async () => {
    currentCheck = null
    set({ isStopping: true })
    saveSessionNow()
    await window.api.app.confirmClose()
  }
}))
