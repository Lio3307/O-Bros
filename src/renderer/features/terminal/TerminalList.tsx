import { PickerDialog } from '../../ui/molecules/PickerDialog'
import { SquareTerminal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLayoutStore } from '../../state/layoutStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { AgentIcon } from '../../ui/organisms/AgentIcon'
import { goToPane } from './goToPane'
import { terminalListItems, type TerminalListItem } from './terminalListItems'

export function TerminalList() {
  const tabs = useWorkspaceStore((state) => state.tabs)
  const activeTabId = useWorkspaceStore((state) => state.activeTabId)
  const setVisible = useLayoutStore((state) => state.setTerminalListVisible)
  const [query, setQuery] = useState('')

  const items = useMemo(() => terminalListItems(tabs, activeTabId, query), [tabs, activeTabId, query])
  const close = () => setVisible(false)

  function pick(item: TerminalListItem): void {
    close()
    goToPane(item.paneId)
  }

  return (
    <PickerDialog
      label="Open terminals"
      placeholder="Find an open terminal by name, folder or agent"
      query={query}
      onQueryChange={setQuery}
      items={items}
      keyOf={(item) => item.paneId}
      onPick={pick}
      onClose={close}
      emptyText={tabs.some((tab) => tab.kind === 'terminal') ? 'No terminal matches.' : 'No terminal is open.'}
      renderItem={(item) => (
        <>
          {item.agentCommand === null ? <SquareTerminal size={14} /> : <AgentIcon command={item.agentCommand} size={14} />}
          <span className="quick-open-name">{item.title}</span>
          <span className="quick-open-path">{item.isCurrent ? `${item.place} · you are here` : item.place}</span>
        </>
      )}
    />
  )
}
