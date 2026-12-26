import { Pin } from 'lucide-react'
import type { MouseEvent } from 'react'
import { pluralize } from '../../../shared/pluralize'
import { useAgentStatusStore } from '../../state/agentStatusStore'
import { useAttentionStore } from '../../state/attentionStore'
import { addToGroup, toggleGroupCollapsed } from '../../state/tabGroupActions'
import { useWorkspaceStore, type TerminalTab, type WorkspaceTab } from '../../state/workspaceStore'
import { cn } from '../../ui/helpers/cn'
import { DisclosureChevron } from '../../ui/atoms/DisclosureChevron'
import type { TabGroup } from './tabGroups'
import { TAB_DRAG_TYPE } from './workspaceSplit'
import './tabGroups.css'

interface TabGroupHeaderProps {
  group: TabGroup
  tabs: WorkspaceTab[]
  look: 'tab' | 'row'
  onOpenMenu: (event: MouseEvent) => void
}

const LOOK_CLASS: Record<TabGroupHeaderProps['look'], string> = {
  tab: 'tab-group-header',
  row: 'row row-session tab-group-row'
}

function useNeedsYou(tabs: TerminalTab[]): boolean {
  const isUnseen = useAttentionStore((state) => tabs.some((tab) => state.tabIds.includes(tab.id)))
  const isAsking = useAgentStatusStore((state) => tabs.some((tab) => Object.keys(tab.panes).some((paneId) => state.statuses[paneId] === 'asking')))
  return isUnseen || isAsking
}

export function TabGroupHeader({ group, tabs, look, onOpenMenu }: TabGroupHeaderProps) {
  const terminals = tabs.filter((tab) => tab.kind === 'terminal')
  const needsYou = useNeedsYou(terminals)

  return (
    <button
      type="button"
      className={LOOK_CLASS[look]}
      title={`${group.name} · ${pluralize(terminals.length, 'terminal', 'terminals')}${group.isPinned ? ' · pinned' : ''}`}
      aria-expanded={!group.isCollapsed}
      onClick={() => toggleGroupCollapsed(group)}
      onContextMenu={(event) => {
        event.preventDefault()
        onOpenMenu(event)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        useWorkspaceStore.getState().setDraggedTab(null)
        addToGroup([event.dataTransfer.getData(TAB_DRAG_TYPE)], group.id)
      }}
    >
      <DisclosureChevron isOpen={!group.isCollapsed} />
      {group.isPinned && <Pin size={12} aria-label="Pinned" />}
      <span className={cn('tab-group-name', look === 'row' && 'row-name')}>{group.name}</span>
      {group.isCollapsed && <span className="tab-group-count">{terminals.length}</span>}
      {group.isCollapsed && needsYou && <span className="tab-attention-dot" title="A terminal in this group needs you" />}
    </button>
  )
}
