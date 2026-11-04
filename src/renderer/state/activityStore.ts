import { create } from 'zustand'
import { keepNewestActivity, type ActivityEntry } from '../../shared/activity'

interface ActivityState {
  entries: ActivityEntry[] | null
  load: () => Promise<void>
  add: (entry: ActivityEntry) => void
}

export const useActivityStore = create<ActivityState>()((set, get) => ({
  entries: null,

  load: async () => {
    try {
      set({ entries: await window.api.activity.list() })
    } catch {
      set({ entries: get().entries ?? [] })
    }
  },

  add: (entry) => {
    const { entries } = get()
    if (entries !== null && !entries.some((known) => known.id === entry.id)) {
      set({ entries: keepNewestActivity([...entries, entry]) })
    }
  }
}))
