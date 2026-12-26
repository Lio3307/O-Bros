import { openFilePaths, useMissingFilesStore } from './state/missingFilesStore'
import { startConversationPinning } from './features/terminal/conversationPinning'
import { useWorkspaceStore } from './state/workspaceStore'
import { useLiveRefresh } from './ui/helpers/useLiveRefresh'
import { useEffect } from 'react'
import { startPaneAgentTracking } from './state/paneAgentTracking'
import { FilesPanel } from './features/files/FilesPanel'
import { FileActionDialogs } from './features/files/FileActionDialogs'
import { QuickOpen } from './features/files/QuickOpen'
import { CommandPalette } from './features/commands/CommandPalette'
import { TerminalList } from './features/terminal/TerminalList'
import { TextPromptHost } from './ui/organisms/TextPromptHost'
import { CloseConfirmModal } from './features/shutdown/CloseConfirmModal'
import { useQuickOpenShortcut } from './features/files/useQuickOpenShortcut'
import { useTerminalZoomShortcuts } from './features/terminal/useTerminalZoomShortcuts'
import { useWorkspaceShortcuts } from './features/terminal/useWorkspaceShortcuts'
import { MainArea } from './shell/MainArea'
import { Rail } from './shell/Rail'
import { SidePanel } from './shell/SidePanel'
import { StatusBar } from './shell/StatusBar'
import { TitleBar } from './shell/TitleBar'
import { ConfirmHost } from './ui/organisms/ConfirmHost'
import { ContinueDialog } from './features/history/ContinueDialog'
import { HandoffCard } from './features/history/HandoffCard'
import { ToastHost } from './ui/organisms/ToastHost'
import { UpdateNoticeCard } from './features/settings/update/UpdateNoticeCard'
import { AppBackground } from './shell/AppBackground'
import { AppTheme } from './shell/AppTheme'
import { useCloseRequestStore } from './state/closeRequestStore'
import { useInstalledCommandsStore } from './state/installedCommandsStore'
import { useLayoutStore } from './state/layoutStore'
import { startProjectTabSync } from './state/projectTabSync'
import { startReviewBaselines } from './state/reviewBaselineWatcher'
import { startTeamBridge } from './features/team/teamBridge'
import { startAgentNotifications } from './features/terminal/agentNotifications'
import { startFolderTrustPrompts } from './features/trust/folderTrustPrompt'
import { startAgentStatusTracking } from './features/terminal/agentStatusTracking'
import { useAgentCatalogStore } from './state/agentCatalogStore'
import { useProjectsStore } from './state/projectsStore'
import { useRefreshStore } from './state/refreshStore'
import { restoreSavedSession, startSessionPersistence } from './state/sessionPersistence'
import { offerSkillUpdates } from './features/team/skillUpdateNotice'
import { startAutomaticUpdates } from './features/settings/update/automaticUpdates'
import { toast } from './state/toastStore'
import { finishStartup } from './startup/startupProgress'

const USAGE_REFRESH_MS = 5 * 60_000
const COMMANDS_RESCAN_AFTER_MS = 30_000

const PROVIDER_COMMANDS = ['claude', 'codex']

function useStartupData(): void {
  const loadProjects = useProjectsStore((state) => state.load)
  const loadInstalledCommands = useInstalledCommandsStore((state) => state.load)
  const rescanInstalledCommands = useInstalledCommandsStore((state) => state.refreshIfOlderThan)
  const refreshAccountsAndUsage = useRefreshStore((state) => state.refresh)

  useEffect(() => {
    restoreSavedSession()
    finishStartup()
    const stopPersistence = startSessionPersistence()
    const stopPaneAgentTracking = startPaneAgentTracking()
    const stopProjectTabSync = startProjectTabSync()
    const stopReviewBaselines = startReviewBaselines()
    const stopTeamBridge = startTeamBridge()
    const stopAgentStatusTracking = startAgentStatusTracking()
    const stopConversationPinning = startConversationPinning()
    const stopAgentNotifications = startAgentNotifications()
    const stopAutomaticUpdates = startAutomaticUpdates()
    const stopFolderTrustPrompts = startFolderTrustPrompts()
    const stopHandlerErrors = window.api.app.onHandlerError((message) => toast.warning(`Dev: ${message}`))
    void useAgentCatalogStore.getState().load()
    PROVIDER_COMMANDS.forEach((command) => void useAgentCatalogStore.getState().loadLogo(command))
    void offerSkillUpdates()
    return () => {
      stopPersistence()
      stopConversationPinning()
      stopPaneAgentTracking()
      stopProjectTabSync()
      stopReviewBaselines()
      stopTeamBridge()
      stopAgentStatusTracking()
      stopAgentNotifications()
      stopAutomaticUpdates()
      stopFolderTrustPrompts()
      stopHandlerErrors()
    }
  }, [])

  useEffect(() => {
    void loadProjects()
  }, [loadProjects])

  useEffect(() => {
    void loadInstalledCommands()
    function rescanWhenWindowIsFocused(): void {
      void rescanInstalledCommands(COMMANDS_RESCAN_AFTER_MS)
    }
    window.addEventListener('focus', rescanWhenWindowIsFocused)
    return () => window.removeEventListener('focus', rescanWhenWindowIsFocused)
  }, [loadInstalledCommands, rescanInstalledCommands])

  useEffect(() => {
    void refreshAccountsAndUsage()
    const timer = setInterval(() => void refreshAccountsAndUsage(), USAGE_REFRESH_MS)
    return () => clearInterval(timer)
  }, [refreshAccountsAndUsage])
}

function useCloseRequests(): void {
  const beginClose = useCloseRequestStore((state) => state.begin)

  useEffect(() => window.api.app.onCloseRequested(() => void beginClose()), [beginClose])
}

function useMissingFileCheck(): void {
  const check = useMissingFilesStore((state) => state.check)
  const fileTabPaths = useWorkspaceStore((state) => openFilePaths(state.tabs).join('|'))
  useEffect(() => {
    void check()
  }, [check, fileTabPaths])
  useLiveRefresh(check)
}

export function App() {
  useStartupData()
  useMissingFileCheck()
  useCloseRequests()
  useTerminalZoomShortcuts()
  useWorkspaceShortcuts()
  useQuickOpenShortcut()
  const sidebarMode = useLayoutStore((state) => state.sidebarMode)
  const section = useLayoutStore((state) => state.section)
  const isFilesPanelOpen = useLayoutStore((state) => state.isFilesPanelOpen)
  const isQuickOpenVisible = useLayoutStore((state) => state.isQuickOpenVisible)
  const isCommandPaletteVisible = useLayoutStore((state) => state.isCommandPaletteVisible)
  const isTerminalListVisible = useLayoutStore((state) => state.isTerminalListVisible)

  return (
    <div className="app">
      <AppTheme />
      <AppBackground />
      <TitleBar />
      <div className="app-body">
        {sidebarMode !== 'hidden' && <Rail />}
        {sidebarMode === 'expanded' && <SidePanel />}
        <MainArea />
        {isFilesPanelOpen && section === 'projects' && <FilesPanel />}
      </div>
      <StatusBar />
      {isQuickOpenVisible && <QuickOpen />}
      {isCommandPaletteVisible && <CommandPalette />}
      {isTerminalListVisible && <TerminalList />}
      <FileActionDialogs />
      <CloseConfirmModal />
      <ConfirmHost />
      <ContinueDialog />
      <HandoffCard />
      <TextPromptHost />
      <ToastHost>
        <UpdateNoticeCard />
      </ToastHost>
    </div>
  )
}
