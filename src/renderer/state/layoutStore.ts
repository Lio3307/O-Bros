import { create } from 'zustand'

export type Section = 'projects' | 'history' | 'changes' | 'activity' | 'settings'
export type SidebarMode = 'expanded' | 'rail' | 'hidden'
export type SettingsPage = 'accounts' | 'agents' | 'agentPermissions' | 'folders' | 'editor' | 'languageServers' | 'terminal' | 'team' | 'shortcuts' | 'storage' | 'backup' | 'about' | 'appearance' | 'integrations'

interface LayoutState {
  section: Section
  sidebarMode: SidebarMode
  settingsPage: SettingsPage
  isFilesPanelOpen: boolean
  isQuickOpenVisible: boolean
  isCommandPaletteVisible: boolean
  isTerminalListVisible: boolean
  selectSection: (section: Section) => void
  openSection: (section: Section) => void
  showSection: (section: Section) => void
  toggleSidebarVisibility: () => void
  toggleFilesPanel: () => void
  openQuickOpen: () => void
  closeQuickOpen: () => void
  openCommandPalette: () => void
  closeCommandPalette: () => void
  setTerminalListVisible: (isVisible: boolean) => void
  selectSettingsPage: (page: SettingsPage) => void
  openSettingsPage: (page: SettingsPage) => void
}

export const useLayoutStore = create<LayoutState>()((set, get) => ({
  section: 'projects',
  sidebarMode: 'expanded',
  settingsPage: 'accounts',
  isFilesPanelOpen: false,
  isQuickOpenVisible: false,
  isCommandPaletteVisible: false,
  isTerminalListVisible: false,

  selectSection: (section) => {
    const { section: currentSection, sidebarMode } = get()
    const isClickingOpenSection = section === currentSection && sidebarMode === 'expanded'
    set({ section, sidebarMode: isClickingOpenSection ? 'rail' : 'expanded' })
  },

  openSection: (section) => set({ section, sidebarMode: 'expanded' }),

  showSection: (section) => set({ section }),

  toggleSidebarVisibility: () => {
    set({ sidebarMode: get().sidebarMode === 'hidden' ? 'expanded' : 'hidden' })
  },

  toggleFilesPanel: () => set({ isFilesPanelOpen: !get().isFilesPanelOpen }),

  openQuickOpen: () => set({ isQuickOpenVisible: true }),

  closeQuickOpen: () => set({ isQuickOpenVisible: false }),

  openCommandPalette: () => set({ isCommandPaletteVisible: true }),

  closeCommandPalette: () => set({ isCommandPaletteVisible: false }),

  setTerminalListVisible: (isTerminalListVisible) => set({ isTerminalListVisible }),

  selectSettingsPage: (settingsPage) => set({ settingsPage }),

  openSettingsPage: (settingsPage) => set({ settingsPage, section: 'settings', sidebarMode: 'expanded' })
}))
