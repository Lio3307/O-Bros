import { tabLocation } from './projectTabs'
import { useMissingFilesStore } from '../../state/missingFilesStore'
import { ChevronDown, Columns2, Pin, Plus, Rows2, Square, SquareArrowOutUpRight, X } from 'lucide-react'
import { FileTypeIcon } from '../../ui/organisms/FileTypeIcon'
import { TerminalTabIcon } from './TerminalTabIcon'
import { TabTeamButton } from './TabTeamButton'
import { accountNameToShow, configDirOf } from '../../../shared/accounts'
import { providerOfCommand } from '../../../shared/agentLaunchers'
import type { DetectedAccount } from '../../../shared/types'
import { useAccountsStore } from '../../state/accountsStore'
import { TabGroupHeader } from './TabGroupHeader'
import { groupMenuItems, terminalGroupItems } from './tabGroupMenu'
import { groupOfTab, isPinnedTab, shownTabsOf, tabUnits } from './tabGroups'
import { pinTerminals } from '../../state/tabGroupActions'
import { clearTabSelection, isSelectingClick, selectTerminal, useTabSelectionStore } from '../../state/tabSelectionStore'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent, type WheelEvent } from 'react'
import { useActiveProjectTabs } from '../../state/activeProjectTabs'
import { useAttentionStore } from '../../state/attentionStore'
import { useAgentStatusStore } from '../../state/agentStatusStore'
import { copyPath, revealInFileExplorer } from '../files/fileActions'
import { openTerminal } from '../../state/openTerminal'
import { requestCloseOtherTabs, requestCloseTab } from '../../state/requestCloseTab'
import { isTerminalNumber, MAX_TERMINAL_NAME_LENGTH, terminalLabel } from '../../../shared/terminalNames'
import { isTerminalTab, useWorkspaceStore, type WorkspaceTab } from '../../state/workspaceStore'
import { areBothTerminals, openTabBeside, openTerminalBeside } from '../../state/splitActions'
import { continueInAnotherAgentItem } from '../history/continueFromTab'
import { isShowingSplit, PANE_DRAG_TYPE, TAB_DRAG_TYPE } from './workspaceSplit'
import { findTabOfPane } from './goToPane'
import { showTab } from '../../state/showTab'
import { cn } from '../../ui/helpers/cn'
import { EditableTitle } from '../../ui/molecules/EditableTitle'
import { PopupMenu, type PopupMenuItem } from '../../ui/molecules/PopupMenu'
import { useShortcutLabel } from '../../state/shortcutsStore'

const MIDDLE_MOUSE_BUTTON = 1

interface OpenMenu {
  x: number
  y: number
  items: PopupMenuItem[]
  anchor?: Element
}

function accountNameOfTab(tab: WorkspaceTab, detected: DetectedAccount[]): string | null {
  const pane = isTerminalTab(tab) ? tab.panes[tab.focusedPaneId] : undefined
  const provider = pane?.agentCommand == null ? null : providerOfCommand(pane.agentCommand)
  return pane === undefined ? null : accountNameToShow(detected, provider, configDirOf(pane.accounts, provider))
}

function tooltipOf(tab: WorkspaceTab, isMissing: boolean, accountName: string | null): string {
  if (tab.kind === 'file') {
    return isMissing ? `${tab.path}\nDeleted or moved outside O-BROS` : tab.path
  }
  const lines = [terminalLabel(tab.title), tab.cwd, accountName === null ? null : `Account: ${accountName}`]
  return lines.filter((line) => line !== null).join('\n')
}

function continueItem(tab: WorkspaceTab): PopupMenuItem[] {
  const item = isTerminalTab(tab) ? continueInAnotherAgentItem(tab) : null
  return item === null ? [] : [{ ...item, hasSeparatorBefore: true }]
}

function splitItems(tab: WorkspaceTab): PopupMenuItem[] {
  const { split, activeTabId, closeSplit } = useWorkspaceStore.getState()
  if (isShowingSplit(split, tab.id) && isShowingSplit(split, activeTabId)) {
    return [{ label: 'Close split', onSelect: closeSplit }]
  }
  if (activeTabId === null || activeTabId === tab.id) {
    return []
  }
  const joins = areBothTerminals(activeTabId, tab.id)
  return [
    { label: joins ? 'Join the current tab, on the right' : 'Open beside', onSelect: () => openTabBeside(tab.id, 'horizontal') },
    { label: joins ? 'Join the current tab, below' : 'Open below', onSelect: () => openTabBeside(tab.id, 'vertical') }
  ]
}

function contextMenuItemsFor(tab: WorkspaceTab, startRenaming: () => void): PopupMenuItem[] {
  const location = tabLocation(tab)
  return [
    ...(isTerminalTab(tab) ? [{ label: 'Rename', onSelect: startRenaming }] : []),
    ...(isTerminalTab(tab) ? terminalGroupItems(tab) : []),
    ...splitItems(tab),
    { label: 'Close', onSelect: () => requestCloseTab(tab.id) },
    { label: 'Close other tabs', onSelect: () => requestCloseOtherTabs(tab.id) },
    {
      label: 'Copy path',
      isDisabled: location === null,
      onSelect: () => void copyPath(location ?? '')
    },
    {
      label: 'Reveal in folder',
      isDisabled: location === null,
      onSelect: () => void revealInFileExplorer(location ?? '')
    },
    ...continueItem(tab)
  ]
}

interface TabItemProps {
  tab: WorkspaceTab
  isActive: boolean
  onOpenMenu: (menu: OpenMenu) => void
}

function TabItem({ tab, isActive, onOpenMenu }: TabItemProps) {
  const renameTab = useWorkspaceStore((state) => state.renameTab)
  const moveTab = useWorkspaceStore((state) => state.moveTab)
  const setDraggedTab = useWorkspaceStore((state) => state.setDraggedTab)
  const isBesideActive = useWorkspaceStore(
    (state) => !isActive && isShowingSplit(state.split, state.activeTabId) && (state.split.first === tab.id || state.split.second === tab.id)
  )
  const needsAttention = useAttentionStore((state) => state.tabIds.includes(tab.id))
  const showsAgentStatus = useAgentStatusStore(
    (state) => tab.kind === 'terminal' && Object.keys(tab.panes).some((paneId) => state.statuses[paneId] !== undefined)
  )

  const isGrouped = useWorkspaceStore((state) => groupOfTab(tab, state.groups) !== null)
  const isPinned = useWorkspaceStore((state) => isPinnedTab(tab, state.groups))
  const isSelected = useTabSelectionStore((state) => state.tabIds.includes(tab.id))
  const accountName = useAccountsStore((state) => accountNameOfTab(tab, state.accounts))
  const showsUnpin = isPinned && !isGrouped

  const [isRenaming, setIsRenaming] = useState(false)
  const isModified = tab.kind === 'file' && tab.isModified
  const isMissing = useMissingFilesStore((state) => tab.kind === 'file' && state.paths.includes(tab.path))

  function handleMouseDown(event: MouseEvent): void {
    if (event.button === MIDDLE_MOUSE_BUTTON) {
      event.preventDefault()
      if (!isPinned) {
        requestCloseTab(tab.id)
      }
    }
  }

  function handleClick(event: MouseEvent): void {
    if (isTerminalTab(tab) && isSelectingClick(event)) {
      selectTerminal(tab.id, event)
      return
    }
    clearTabSelection()
    showTab(tab.id)
  }

  function renameOnDoubleClick(event: MouseEvent<HTMLDivElement>): void {
    const target = event.target as Element
    if (isTerminalTab(tab) && !isSelectingClick(event) && event.currentTarget.contains(target) && target.closest('button') === null) {
      setIsRenaming(true)
    }
  }

  return (
    <div
      className={cn(
        'tab',
        isTerminalTab(tab) && isTerminalNumber(tab.title) && 'tab-numbered',
        isActive && 'tab-active',
        isRenaming && 'tab-renaming',
        isBesideActive && 'tab-beside',
        isMissing && 'tab-missing',
        isGrouped && 'tab-grouped',
        isSelected && 'tab-selected'
      )}
      title={tooltipOf(tab, isMissing, accountName)}
      draggable={!isRenaming}
      onDoubleClick={renameOnDoubleClick}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onContextMenu={(event) => {
        event.preventDefault()
        onOpenMenu({ x: event.clientX, y: event.clientY, items: contextMenuItemsFor(tab, () => setIsRenaming(true)) })
      }}
      onDragStart={(event) => {
        event.dataTransfer.setData(TAB_DRAG_TYPE, tab.id)
        event.dataTransfer.effectAllowed = 'move'
        setDraggedTab(tab.id)
      }}
      onDragEnd={() => setDraggedTab(null)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        setDraggedTab(null)
        moveTab(event.dataTransfer.getData(TAB_DRAG_TYPE), tab.id)
      }}
    >
      {tab.kind === 'terminal' ? <TerminalTabIcon tab={tab} /> : <FileTypeIcon path={tab.path} />}
      {tab.kind === 'terminal' ? (
        <EditableTitle
          className="tab-title"
          value={tab.title}
          maxLength={MAX_TERMINAL_NAME_LENGTH}
          isEditing={isRenaming}
          onEditingChange={setIsRenaming}
          onCommit={(title) => renameTab(tab.id, title)}
        />
      ) : (
        <span className="tab-title">{tab.title}</span>
      )}
      {tab.kind === 'terminal' && <TabTeamButton tab={tab} />}
      {isModified && <span className="tab-modified-dot" title="Unsaved changes" />}
      {needsAttention && !isActive && !showsAgentStatus && <span className="tab-attention-dot" title="Finished while you were away" />}
      <button
        type="button"
        className={cn('tab-close', showsUnpin && 'tab-unpin')}
        title={showsUnpin ? 'Unpin' : 'Close tab'}
        onClick={(event) => {
          event.stopPropagation()
          if (showsUnpin) {
            pinTerminals([tab.id], false)
          } else {
            requestCloseTab(tab.id)
          }
        }}
      >
        {showsUnpin ? <Pin size={14} /> : <X size={14} />}
      </button>
    </div>
  )
}

export function TabBar() {
  const tabs = useActiveProjectTabs()
  const groups = useWorkspaceStore((state) => state.groups)
  const units = useMemo(() => tabUnits(tabs, groups), [tabs, groups])
  const activeTabId = useWorkspaceStore((state) => state.activeTabId)
  const splitPane = useWorkspaceStore((state) => state.splitPane)
  const closeSplit = useWorkspaceStore((state) => state.closeSplit)
  const isSplitShown = useWorkspaceStore((state) => isShowingSplit(state.split, state.activeTabId))
  const splitRightLabel = useShortcutLabel('splitRight')
  const splitDownLabel = useShortcutLabel('splitDown')
  const clearAttention = useAttentionStore((state) => state.clear)
  const isDraggingPane = useWorkspaceStore((state) => state.draggedPaneId !== null)
  const [openMenu, setOpenMenu] = useState<OpenMenu | null>(null)
  const [isPaneOverBar, setIsPaneOverBar] = useState(false)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const closeMenu = useCallback(() => setOpenMenu(null), [])

  const activeTab = tabs.find((tab) => tab.id === activeTabId)
  const splittableTab =
    activeTab?.kind === 'terminal' && Object.keys(activeTab.panes).length === 1 ? activeTab : null

  useEffect(() => {
    function clearActiveTabAttention(): void {
      if (activeTabId !== null) {
        clearAttention(activeTabId)
      }
    }
    clearActiveTabAttention()
    window.addEventListener('focus', clearActiveTabAttention)
    return () => window.removeEventListener('focus', clearActiveTabAttention)
  }, [activeTabId, clearAttention])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (scroller === null) {
      return
    }
    const observer = new ResizeObserver(() => scroller.querySelector('.tab-active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }))
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [activeTabId, tabs.length, activeTab?.title])

  function scrollTabsSideways(event: WheelEvent<HTMLDivElement>): void {
    if (scrollerRef.current !== null && event.deltaX === 0) {
      scrollerRef.current.scrollLeft += event.deltaY
    }
  }

  function showAllTabs(event: MouseEvent<HTMLButtonElement>): void {
    const anchor = event.currentTarget
    const bounds = anchor.getBoundingClientRect()
    setOpenMenu({
      anchor,
      x: bounds.left,
      y: bounds.bottom + 4,
      items: tabs.map((tab) => ({
        label: isTerminalTab(tab) ? terminalLabel(tab.title) : tab.title,
        isActive: tab.id === activeTabId,
        onSelect: () => showTab(tab.id)
      }))
    })
  }

  function dropPaneIntoNewTab(event: DragEvent<HTMLDivElement>): void {
    const paneId = event.dataTransfer.getData(PANE_DRAG_TYPE)
    const source = paneId === '' ? null : findTabOfPane(paneId)
    if (source === null) {
      return
    }
    event.preventDefault()
    setIsPaneOverBar(false)
    useWorkspaceStore.getState().setDraggedPane(null)
    useWorkspaceStore.getState().movePaneToNewTab(source.id, paneId)
  }

  return (
    <div
      className="tab-bar"
      onDragOver={(event) => {
        if (isDraggingPane) {
          event.preventDefault()
          setIsPaneOverBar(true)
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsPaneOverBar(false)
        }
      }}
      onDrop={dropPaneIntoNewTab}
    >
      <div className="tab-list">
        <div className="tab-scroller" ref={scrollerRef} onWheel={scrollTabsSideways}>
          {units.map((unit) => {
            const { group } = unit
            return (
              <Fragment key={unit.key}>
                {group !== null && (
                  <TabGroupHeader
                    group={group}
                    tabs={unit.tabs}
                    look="tab"
                    onOpenMenu={(event) => setOpenMenu({ x: event.clientX, y: event.clientY, items: groupMenuItems(group) })}
                  />
                )}
                {shownTabsOf(unit, activeTabId).map((tab) => (
                  <TabItem key={tab.id} tab={tab} isActive={tab.id === activeTabId} onOpenMenu={setOpenMenu} />
                ))}
              </Fragment>
            )
          })}
        </div>
        {isDraggingPane && (
          <div className={cn('tab-drop-slot', isPaneOverBar && 'tab-drop-slot-over')}>
            <SquareArrowOutUpRight size={14} />
            Drop for its own tab
          </div>
        )}
        <button type="button" className="tab-new" title="New terminal" onClick={() => openTerminal(null)}>
          <Plus size={16} />
        </button>
      </div>
      <div className="tab-bar-actions">
        {tabs.length > 1 && (
          <button type="button" title="All tabs" onClick={showAllTabs}>
            <ChevronDown size={16} />
          </button>
        )}
        {isSplitShown && (
          <button type="button" title="Close split and show one tab" aria-label="Close split" onClick={closeSplit}>
            <Square size={16} />
          </button>
        )}
        {!isSplitShown && activeTab?.kind === 'file' && (
          <>
            <button type="button" title="Open a terminal to the right" aria-label="Open a terminal to the right" onClick={() => openTerminalBeside('horizontal')}>
              <Columns2 size={16} />
            </button>
            <button type="button" title="Open a terminal below" aria-label="Open a terminal below" onClick={() => openTerminalBeside('vertical')}>
              <Rows2 size={16} />
            </button>
          </>
        )}
        {splittableTab !== null && (
          <>
            <button
              type="button"
              title={`Split right (${splitRightLabel})`}
              onClick={() => splitPane(splittableTab.id, splittableTab.focusedPaneId, 'horizontal')}
            >
              <Columns2 size={16} />
            </button>
            <button
              type="button"
              title={`Split down (${splitDownLabel})`}
              onClick={() => splitPane(splittableTab.id, splittableTab.focusedPaneId, 'vertical')}
            >
              <Rows2 size={16} />
            </button>
          </>
        )}
      </div>
      {openMenu !== null && <PopupMenu x={openMenu.x} y={openMenu.y} items={openMenu.items} anchor={openMenu.anchor} onClose={closeMenu} />}
    </div>
  )
}
