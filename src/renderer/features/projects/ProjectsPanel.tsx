import { Bot, Folder, FolderOpen, FolderPlus, GitBranch, Terminal } from 'lucide-react'
import { showTab } from '../../state/showTab'
import { closestProject } from '../../../shared/closestProject'
import { findTerminalPane } from '../../state/focusTerminalPane'
import { membersOfTab, useTeamStore } from '../../state/teamStore'
import { SessionMembers } from './SessionMembers'
import { useCallback, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { isPrimaryBranch } from '../../../shared/gitSync'
import { isPathInside } from '../../../shared/paths'
import { formatAge } from '../../../shared/time'
import type { ProjectRoot, TeamMember } from '../../../shared/types'
import { useCollapsedRootsStore } from '../../state/collapsedRootsStore'
import { useAttentionStore } from '../../state/attentionStore'
import { agentStatusOf, programOf, shortAgentName, shownLaunchers, type AgentLauncher } from '../../../shared/agentLaunchers'
import { useAgentLaunchersStore } from '../../state/agentLaunchersStore'
import { useInstalledCommandsStore } from '../../state/installedCommandsStore'
import { useLayoutStore } from '../../state/layoutStore'
import { openAgent, openTerminal } from '../../state/openTerminal'
import { AgentIcon } from '../../ui/AgentIcon'
import { AgentStatusBadge } from '../../ui/AgentStatusBadge'
import { useProjectsStore } from '../../state/projectsStore'
import { toast } from '../../state/toastStore'
import { isTerminalTab, useWorkspaceStore, type TerminalTab } from '../../state/workspaceStore'
import { PanelHeader } from '../../ui/PanelHeader'
import { ScriptsList, useProjectScripts } from './ScriptsList'
import { belongsToProject } from '../terminal/projectTabs'
import { TerminalTabIcon } from '../terminal/TerminalTabIcon'
import { placeSessions } from './sessionPlacement'
import { useLiveRefresh } from '../../ui/useLiveRefresh'
import { useNow } from '../../ui/useNow'
import './projects.css'
import { Button } from '../../ui/Button'
import { DisclosureChevron } from '../../ui/DisclosureChevron'
import { cn } from '../../ui/cn'
import { Notice } from '../../ui/Notice'
import { ShowMoreToggle } from './ShowMoreToggle'
import { LoadingText } from '../../ui/LoadingText'
import { ProjectsDropZone } from './ProjectsDropZone'
import { pluralize } from '../../../shared/pluralize'
import { Collapsible } from '../../ui/Collapsible'
import { PopupMenu, type PopupMenuItem } from '../../ui/PopupMenu'
import { endFolderDrag, startFolderDrag, useFolderDropTarget } from './folderMove'
import { buildProjectFolderMenuItems, openFolderDelete, openFolderRename } from './projectFolderMenu'

interface OpenMenu {
  x: number
  y: number
  items: PopupMenuItem[]
}

function useFolderMenu(folderPath: string) {
  const [openMenu, setOpenMenu] = useState<OpenMenu | null>(null)
  const closeMenu = useCallback(() => setOpenMenu(null), [])

  function showMenu(event: MouseEvent): void {
    event.preventDefault()
    setOpenMenu({ x: event.clientX, y: event.clientY, items: buildProjectFolderMenuItems(folderPath) })
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'F2') {
      openFolderRename(folderPath)
    } else if (event.key === 'Delete') {
      openFolderDelete(folderPath)
    }
  }

  const menu = openMenu !== null && <PopupMenu x={openMenu.x} y={openMenu.y} items={openMenu.items} onClose={closeMenu} />
  return { menu, isMenuOpen: openMenu !== null, showMenu, handleKeyDown }
}

const SESSION_AGE_REFRESH_MS = 60_000

function BranchLabel({ branch }: { branch: string }) {
  const className = isPrimaryBranch(branch) ? 'branch-label' : 'branch-label branch-label-feature'
  return (
    <span className={className} title={`Current branch: ${branch}`}>
      <GitBranch size={12} />
      {branch}
    </span>
  )
}

function SessionRow({ session, folderPath, now }: { session: TerminalTab; folderPath: string; now: number }) {
  const activeTabId = useWorkspaceStore((state) => state.activeTabId)
  const activeProjectPath = useProjectsStore((state) => state.activeProjectPath)
  const selectProject = useProjectsStore((state) => state.selectProject)
  const isShowingMember = useTeamStore((state) => state.shownMemberId !== null)
  const members = useTeamStore((state) => state.members)
  const sessionMembers = membersOfTab(members, Object.keys(session.panes))
  const isSelected = session.id === activeTabId && !isShowingMember

  const row = (
    <button
      type="button"
      className={isSelected ? 'row row-session row-selected' : 'row row-session'}
      title={sessionMembers.length === 0 ? undefined : `${session.title} · lead of ${pluralize(sessionMembers.length, 'team member', 'team members')}`}
      onClick={() => {
        if (!belongsToProject(session, activeProjectPath)) {
          selectProject(folderPath)
        }
        showTab(session.id)
      }}
    >
      <TerminalTabIcon tab={session} />
      <span className="row-name">{session.title}</span>
      <span className="muted">{formatAge(session.createdAt, now)}</span>
    </button>
  )
  if (sessionMembers.length === 0) {
    return row
  }
  return (
    <div className="session-group">
      {row}
      <SessionMembers members={sessionMembers} now={now} />
    </div>
  )
}

function useLeadClosedMembers(rootPath: string): TeamMember[] {
  const members = useTeamStore((state) => state.members)
  const roots = useProjectsStore((state) => state.roots)
  useWorkspaceStore((state) => state.tabs)
  return members.filter(
    (member) =>
      findTerminalPane(member.summonedByPaneId) === null &&
      member.cwd !== null &&
      closestProject(member.cwd, roots)?.path === rootPath
  )
}

function LeadClosedMembers({ orphans, now }: { orphans: TeamMember[]; now: number }) {
  if (orphans.length === 0) {
    return null
  }
  return (
    <div className="session-group">
      <div className="row row-session session-group-closed" title="The terminal that summoned these members was closed">
        <Bot size={14} />
        <span className="row-name">Lead closed</span>
      </div>
      <SessionMembers members={orphans} now={now} />
    </div>
  )
}

const VISIBLE_NESTED_SESSIONS = 3

function FolderSessions({ sessions, folderPath, now }: { sessions: TerminalTab[]; folderPath: string; now: number }) {
  const [isExpanded, setIsExpanded] = useState(false)
  if (sessions.length === 0) {
    return null
  }
  const shown = isExpanded ? sessions : sessions.slice(0, VISIBLE_NESTED_SESSIONS)
  const hiddenCount = sessions.length - shown.length

  return (
    <div className="folder-sessions">
      {shown.map((session) => (
        <SessionRow key={session.id} session={session} folderPath={folderPath} now={now} />
      ))}
      <ShowMoreToggle hiddenCount={hiddenCount} canShowFewer={isExpanded && sessions.length > VISIBLE_NESTED_SESSIONS} onChange={setIsExpanded} />
    </div>
  )
}

function RootSessions({ sessions, rootPath, now }: { sessions: TerminalTab[]; rootPath: string; now: number }) {
  if (sessions.length === 0) {
    return null
  }
  return (
    <div className="root-section">
      <h3 className="section-label">Open sessions</h3>
      {sessions.map((session) => (
        <SessionRow key={session.id} session={session} folderPath={rootPath} now={now} />
      ))}
    </div>
  )
}

function useFinishedElsewhere(): (folderPath: string) => boolean {
  const tabs = useWorkspaceStore((state) => state.tabs)
  const attentionTabIds = useAttentionStore((state) => state.tabIds)
  const activeProjectPath = useProjectsStore((state) => state.activeProjectPath)

  return (folderPath) =>
    folderPath !== activeProjectPath &&
    tabs.filter(isTerminalTab).some((tab) => {
      const isInFolder = tab.cwd !== null && isPathInside(tab.cwd, folderPath)
      return isInFolder && attentionTabIds.includes(tab.id)
    })
}

interface FolderListProps {
  root: ProjectRoot
  sessionsByFolder: Map<string, TerminalTab[]>
  now: number
}

interface FolderRowProps {
  folder: ProjectRoot['folders'][number]
  sessions: TerminalTab[]
  hasFinished: boolean
  now: number
}

function FolderRow({ folder, sessions, hasFinished, now }: FolderRowProps) {
  const activeProjectPath = useProjectsStore((state) => state.activeProjectPath)
  const selectProject = useProjectsStore((state) => state.selectProject)
  const isCollapsed = useCollapsedRootsStore((state) => state.paths.includes(folder.path))
  const toggleCollapsed = useCollapsedRootsStore((state) => state.toggle)
  const hasSessions = sessions.length > 0
  const isCurrentProject = folder.path === activeProjectPath
  const { menu, isMenuOpen, showMenu, handleKeyDown } = useFolderMenu(folder.path)
  const { isOver, dropHandlers } = useFolderDropTarget(folder.path)

  return (
    <>
      <div className={cn('folder-row', isOver && 'folder-drop-over')} {...dropHandlers}>
        {hasSessions ? (
          <button
            type="button"
            className="icon-button folder-toggle"
            title={isCollapsed ? 'Show its terminals' : 'Hide its terminals'}
            aria-expanded={!isCollapsed}
            onClick={() => toggleCollapsed(folder.path)}
          >
            <DisclosureChevron isOpen={!isCollapsed} />
          </button>
        ) : (
          <span className="folder-toggle" />
        )}
        <button
          type="button"
          title={folder.path}
          className={cn('row', isCurrentProject && 'row-current-project', isMenuOpen && 'row-menu-open')}
          aria-current={isCurrentProject ? 'true' : undefined}
          draggable
          onDragStart={(event) => startFolderDrag(event, folder.path)}
          onDragEnd={endFolderDrag}
          onContextMenu={showMenu}
          onKeyDown={handleKeyDown}
          onClick={() => selectProject(folder.path)}
        >
          {hasSessions && !isCollapsed ? <FolderOpen size={14} /> : <Folder size={14} />}
          <span className="row-name">{folder.name}</span>
          {folder.branch !== null && <BranchLabel branch={folder.branch} />}
          {hasSessions && isCollapsed && (
            <span className="folder-session-count" title={pluralize(sessions.length, 'open terminal', 'open terminals')}>
              <Terminal size={12} />
              {sessions.length}
            </span>
          )}
          {hasFinished && <span className="tab-attention-dot" title="A terminal here finished while you were away" />}
        </button>
        {menu}
      </div>
      <Collapsible isOpen={!isCollapsed}>
        <FolderSessions sessions={sessions} folderPath={folder.path} now={now} />
      </Collapsible>
    </>
  )
}

function FolderList({ root, sessionsByFolder, now }: FolderListProps) {
  const hasFinishedElsewhere = useFinishedElsewhere()

  if (root.folders.length === 0) {
    return null
  }

  return (
    <div className="root-section">
      <h3 className="section-label">Folders</h3>
      {root.folders.map((folder) => (
        <FolderRow
          key={folder.path}
          folder={folder}
          sessions={sessionsByFolder.get(folder.path) ?? []}
          hasFinished={hasFinishedElsewhere(folder.path)}
          now={now}
        />
      ))}
    </div>
  )
}

function MissingRootNotice({ root }: { root: ProjectRoot }) {
  const relocateRoot = useProjectsStore((state) => state.relocateRoot)
  const removeRoot = useProjectsStore((state) => state.removeRoot)

  return (
    <Notice
      tone="warning"
      className="missing-root-notice"
      title="Folder not found"
      actions={
        <>
          <Button variant="primary" onClick={() => relocateRoot(root.path)}>
            Locate…
          </Button>
          <Button variant="outline" onClick={() => removeRoot(root.path)}>
            Remove
          </Button>
        </>
      }
    >
      It was moved or deleted, or its drive is not connected. When the folder is back, it shows up again by itself.
    </Notice>
  )
}

function RootBlock({ root }: { root: ProjectRoot }) {
  const isCollapsed = useCollapsedRootsStore((state) => state.paths.includes(root.path))
  const toggleCollapsed = useCollapsedRootsStore((state) => state.toggle)
  const activeProjectPath = useProjectsStore((state) => state.activeProjectPath)
  const selectProject = useProjectsStore((state) => state.selectProject)
  const tabs = useWorkspaceStore((state) => state.tabs)
  const now = useNow(SESSION_AGE_REFRESH_MS)
  const allRoots = useProjectsStore((state) => state.roots)
  const nestedRootPaths = allRoots.filter((other) => other.path !== root.path && isPathInside(other.path, root.path)).map((other) => other.path)
  const placement = placeSessions(
    tabs.filter(isTerminalTab),
    root.path,
    root.folders.map((folder) => folder.path),
    nestedRootPaths
  )
  const orphans = useLeadClosedMembers(root.path)
  const scripts = useProjectScripts(root)
  const hasContent = placement.atRoot.length > 0 || orphans.length > 0 || root.folders.length > 0 || (scripts?.scripts.length ?? 0) > 0
  const { isOver, dropHandlers } = useFolderDropTarget(root.path)

  return (
    <section className="root-block">
      <div className={cn('root-header', root.isMissing && 'root-header-missing', isOver && 'folder-drop-over')} {...dropHandlers}>
        {hasContent ? (
          <button
            type="button"
            className="icon-button"
            title="Show or hide folders"
            aria-expanded={!isCollapsed}
            onClick={() => toggleCollapsed(root.path)}
          >
            <DisclosureChevron isOpen={!isCollapsed} />
          </button>
        ) : (
          <span className="root-toggle-space" />
        )}
        <button
          type="button"
          className={cn('root-name', root.path === activeProjectPath && 'root-name-current')}
          title={root.path}
          aria-current={root.path === activeProjectPath ? 'true' : undefined}
          onClick={() => selectProject(root.path)}
        >
          {root.name}
        </button>
        {root.branch !== null && <BranchLabel branch={root.branch} />}
      </div>
      {root.isMissing && <MissingRootNotice root={root} />}
      <Collapsible isOpen={!isCollapsed}>
        <RootSessions sessions={placement.atRoot} rootPath={root.path} now={now} />
        <LeadClosedMembers orphans={orphans} now={now} />
        <FolderList root={root} sessionsByFolder={placement.byFolderPath} now={now} />
        <ScriptsList rootPath={root.path} project={scripts} />
      </Collapsible>
    </section>
  )
}

export function ProjectsPanel() {
  const roots = useProjectsStore((state) => state.roots)
  const hasLoadedProjects = useProjectsStore((state) => state.hasLoaded)
  const loadProjects = useProjectsStore((state) => state.load)
  const addRoot = useProjectsStore((state) => state.addRoot)
  const savedLaunchers = useAgentLaunchersStore((state) => state.launchers)
  const shownIds = useAgentLaunchersStore((state) => state.shownIds)
  const launchers = shownLaunchers(savedLaunchers, shownIds)
  const openSection = useLayoutStore((state) => state.openSection)
  const selectSettingsPage = useLayoutStore((state) => state.selectSettingsPage)

  const installedCommands = useInstalledCommandsStore((state) => state.commands)

  useLiveRefresh(useCallback(() => loadProjects(), [loadProjects]))

  function chooseAgents(): void {
    selectSettingsPage('agents')
    openSection('settings')
  }

  async function startAgent(launcher: AgentLauncher): Promise<void> {
    if (agentStatusOf(launcher.command, installedCommands) === 'missing') {
      await useInstalledCommandsStore.getState().load()
    }
    const latestCommands = useInstalledCommandsStore.getState().commands
    if (agentStatusOf(launcher.command, latestCommands) === 'missing') {
      toast.warning(`"${programOf(launcher.command)}" was not found in your PATH. Check it in Settings, Agents.`)
      chooseAgents()
      return
    }
    await openAgent(launcher)
  }

  return (
    <ProjectsDropZone className="panel-content">
      <div className="panel-sticky">
        <PanelHeader title="Projects">
          <Button variant="icon" title="Open a folder" onClick={() => addRoot()}>
            <FolderPlus size={16} />
          </Button>
        </PanelHeader>
        <div className="start-buttons">
          {launchers.map((launcher) => (
            <Button
              key={launcher.id}
              variant="outline"
              className="agent-button"
              title={`${shortAgentName(launcher.name)}: run "${launcher.command}" in the selected folder`}
              aria-label={shortAgentName(launcher.name)}
              onClick={() => startAgent(launcher)}
            >
              <AgentIcon command={launcher.command} size={16} />
              <AgentStatusBadge command={launcher.command} showLabel={false} />
            </Button>
          ))}
          {launchers.length === 0 && (
            <Button variant="outline" title="Choose agent buttons" onClick={chooseAgents}>
              <Bot size={14} /> Agents
            </Button>
          )}
          <Button variant="outline" title="Plain terminal in the selected folder" onClick={() => openTerminal(null)}>
            <Terminal size={14} />
          </Button>
        </div>
      </div>
      {!hasLoadedProjects && (
        <p className="panel-empty">
          <LoadingText text="Loading projects…" isDelayed />
        </p>
      )}
      {hasLoadedProjects && roots.length === 0 && <p className="panel-empty">No projects yet. Press the folder button above, or drop a folder here.</p>}
      {roots.map((root) => (
        <RootBlock key={root.path} root={root} />
      ))}
    </ProjectsDropZone>
  )
}
