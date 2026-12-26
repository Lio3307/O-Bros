import { Pin } from 'lucide-react'
import { useCallback, useState, type MouseEvent } from 'react'
import { pluralize } from '../../../shared/pluralize'
import { formatAge } from '../../../shared/time'
import { requestCloseTab } from '../../state/requestCloseTab'
import { useProjectsStore } from '../../state/projectsStore'
import { showTab } from '../../state/showTab'
import { clearTabSelection, isSelectingClick, selectTerminal, useTabSelectionStore } from '../../state/tabSelectionStore'
import { membersOfTab, useTeamStore } from '../../state/teamStore'
import { useWorkspaceStore, type TerminalTab } from '../../state/workspaceStore'
import { cn } from '../../ui/helpers/cn'
import { PopupMenu, type PopupMenuItem } from '../../ui/molecules/PopupMenu'
import { belongsToProject } from '../terminal/projectTabs'
import { TabGroupHeader } from '../terminal/TabGroupHeader'
import { groupMenuItems, terminalGroupItems } from '../terminal/tabGroupMenu'
import { shownTabsOf, type TabUnit } from '../terminal/tabGroups'
import { TerminalTabIcon } from '../terminal/TerminalTabIcon'
import { SessionMembers } from './SessionMembers'

type OpenMenuAt = (event: MouseEvent, items: PopupMenuItem[]) => void

interface SessionRowProps {
  session: TerminalTab
  folderPath: string
  now: number
  onOpenMenu: OpenMenuAt
}

function SessionRow({ session, folderPath, now, onOpenMenu }: SessionRowProps) {
  const activeTabId = useWorkspaceStore((state) => state.activeTabId)
  const activeProjectPath = useProjectsStore((state) => state.activeProjectPath)
  const selectProject = useProjectsStore((state) => state.selectProject)
  const isShowingMember = useTeamStore((state) => state.shownMemberId !== null)
  const members = useTeamStore((state) => state.members)
  const isPicked = useTabSelectionStore((state) => state.tabIds.includes(session.id))
  const sessionMembers = membersOfTab(members, Object.keys(session.panes))
  const isSelected = session.id === activeTabId && !isShowingMember

  const row = (
    <button
      type="button"
      className={cn('row row-session', isSelected && 'row-selected', isPicked && 'row-picked')}
      title={sessionMembers.length === 0 ? undefined : `${session.title} · lead of ${pluralize(sessionMembers.length, 'team member', 'team members')}`}
      onContextMenu={(event) =>
        onOpenMenu(event, [...terminalGroupItems(session), { label: 'Close', hasSeparatorBefore: true, onSelect: () => void requestCloseTab(session.id) }])
      }
      onClick={(event) => {
        if (isSelectingClick(event)) {
          selectTerminal(session.id, event)
          return
        }
        clearTabSelection()
        if (!belongsToProject(session, activeProjectPath)) {
          selectProject(folderPath)
        }
        showTab(session.id)
      }}
    >
      <TerminalTabIcon tab={session} />
      <span className="row-name">{session.title}</span>
      {session.isPinned === true && <Pin size={12} className="row-pin" aria-label="Pinned" />}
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

export function SessionRows({ units, folderPath, now }: { units: TabUnit<TerminalTab>[]; folderPath: string; now: number }) {
  const activeTabId = useWorkspaceStore((state) => state.activeTabId)
  const [menu, setMenu] = useState<{ x: number; y: number; items: PopupMenuItem[] } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  function openMenu(event: MouseEvent, items: PopupMenuItem[]): void {
    event.preventDefault()
    setMenu({ x: event.clientX, y: event.clientY, items })
  }

  return (
    <>
      {units.map((unit) => {
        const { group } = unit
        const rows = shownTabsOf(unit, activeTabId).map((session) => (
          <SessionRow key={session.id} session={session} folderPath={folderPath} now={now} onOpenMenu={openMenu} />
        ))
        if (group === null) {
          return rows
        }
        return (
          <div key={unit.key}>
            <TabGroupHeader group={group} tabs={unit.tabs} look="row" onOpenMenu={(event) => openMenu(event, groupMenuItems(group))} />
            {rows.length > 0 && <div className="tab-group-sessions">{rows}</div>}
          </div>
        )
      })}
      {menu !== null && <PopupMenu x={menu.x} y={menu.y} items={menu.items} onClose={closeMenu} />}
    </>
  )
}
