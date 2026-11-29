import type { ReactElement } from 'react'
import { useLayoutStore, type SettingsPage as SettingsPageId } from '../../state/layoutStore'
import { AboutPage } from './AboutPage'
import { AppearancePage } from './AppearancePage'
import { AgentsPage } from './AgentsPage'
import { BackupPage } from './backup/BackupPage'
import { EditorSettingsPage } from './EditorSettingsPage'
import { IntegrationsPage } from './integrations/IntegrationsPage'
import { AgentPermissionsPage } from './permissions/AgentPermissionsPage'
import { ProjectFoldersPage } from './ProjectFoldersPage'
import { ProviderAccountsPage } from './ProviderAccountsPage'
import { ShortcutsPage } from './ShortcutsPage'
import { LanguageServersPage } from './LanguageServersPage'
import { StoragePage } from './StoragePage'
import { TeamSettingsPage } from './TeamSettingsPage'
import { TerminalSettingsPage } from './TerminalSettingsPage'

const pageByName: Record<SettingsPageId, () => ReactElement> = {
  accounts: () => <ProviderAccountsPage />,
  agents: () => <AgentsPage />,
  agentPermissions: () => <AgentPermissionsPage />,
  folders: () => <ProjectFoldersPage />,
  editor: () => <EditorSettingsPage />,
  languageServers: () => <LanguageServersPage />,
  terminal: () => <TerminalSettingsPage />,
  team: () => <TeamSettingsPage />,
  shortcuts: () => <ShortcutsPage />,
  storage: () => <StoragePage />,
  backup: () => <BackupPage />,
  about: () => <AboutPage />,
  appearance: () => <AppearancePage />,
  integrations: () => <IntegrationsPage />
}

export function SettingsPage() {
  const settingsPage = useLayoutStore((state) => state.settingsPage)
  return pageByName[settingsPage]()
}
