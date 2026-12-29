import { parseSession, serializeSession, type SessionSnapshot } from '../features/terminal/sessionSnapshot'
import { useRestoreOffersStore } from './restoreOffersStore'
import { useWorkspaceStore } from './workspaceStore'
import { readStored, writeStored } from './browserStorage'

const STORAGE_KEY = 'o-bros.session'
const SAVE_DELAY_MS = 500

export function loadSavedSession(): SessionSnapshot | null {
  return parseSession(readStored(STORAGE_KEY))
}

export function saveSessionNow(): void {
  const { tabs, groups, activeTabId, split } = useWorkspaceStore.getState()
  writeStored(STORAGE_KEY, serializeSession({ tabs, groups, activeTabId, split }))
}

export function startSessionPersistence(): () => void {
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  const stopListening = useWorkspaceStore.subscribe((state, previous) => {
    if (state.tabs === previous.tabs && state.groups === previous.groups && state.activeTabId === previous.activeTabId && state.split === previous.split) {
      return
    }
    if (saveTimer !== null) {
      clearTimeout(saveTimer)
    }
    saveTimer = setTimeout(saveSessionNow, SAVE_DELAY_MS)
  })

  return () => {
    stopListening()
    if (saveTimer !== null) {
      clearTimeout(saveTimer)
    }
  }
}

export function restoreSavedSession(): void {
  const saved = loadSavedSession()
  if (saved !== null && useWorkspaceStore.getState().tabs.length === 0) {
    useWorkspaceStore.getState().restoreTabs(saved.tabs, saved.activeTabId, saved.split, saved.groups)
    void useRestoreOffersStore.getState().offerFor(saved.tabs)
  }
}
