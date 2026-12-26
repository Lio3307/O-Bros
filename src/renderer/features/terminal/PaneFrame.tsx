import { useState } from 'react'
import { MAX_TERMINAL_NAME_LENGTH, terminalLabel } from '../../../shared/terminalNames'
import { Columns2, Rows2, SquareArrowOutUpRight, X } from 'lucide-react'
import { isAgentCommand } from '../../../shared/agentLaunchers'
import { useAgentCatalogStore } from '../../state/agentCatalogStore'
import { useAgentLaunchersStore } from '../../state/agentLaunchersStore'
import { requestClosePane } from '../../state/requestCloseTab'
import { useWorkspaceStore, type TerminalTab } from '../../state/workspaceStore'
import { useShortcutLabel } from '../../state/shortcutsStore'
import { EditableTitle } from '../../ui/molecules/EditableTitle'
import { showDragLabel } from '../../ui/helpers/dragLabel'
import { PaneAgentStatus } from './PaneAgentStatus'
import { PANE_DRAG_TYPE } from './workspaceSplit'
import { TerminalView } from './TerminalView'

interface PaneFrameProps {
  tab: TerminalTab
  paneId: string
  isVisible: boolean
  isFocusedSide: boolean
}

export function PaneFrame({ tab, paneId, isVisible, isFocusedSide }: PaneFrameProps) {
  const splitPane = useWorkspaceStore((state) => state.splitPane)
  const renamePane = useWorkspaceStore((state) => state.renamePane)
  const focusPane = useWorkspaceStore((state) => state.focusPane)
  const movePaneToNewTab = useWorkspaceStore((state) => state.movePaneToNewTab)
  const setDraggedPane = useWorkspaceStore((state) => state.setDraggedPane)
  const splitRightLabel = useShortcutLabel('splitRight')
  const splitDownLabel = useShortcutLabel('splitDown')
  const closePaneLabel = useShortcutLabel('closePane')
  const launchers = useAgentLaunchersStore((state) => state.launchers)
  const registry = useAgentCatalogStore((state) => state.registry)

  const [isRenaming, setIsRenaming] = useState(false)

  const pane = tab.panes[paneId]
  const hasSeveralPanes = Object.keys(tab.panes).length > 1
  const isFocused = hasSeveralPanes && tab.focusedPaneId === paneId
  const frameClassName = isFocused ? 'pane-frame pane-frame-focused' : 'pane-frame'

  return (
    <div className={frameClassName} onMouseDown={() => focusPane(tab.id, paneId)}>
      {hasSeveralPanes && (
        <div
          className="pane-header"
          draggable={!isRenaming}
          title={`${terminalLabel(pane.title)}
Drag to move this pane`}
          onDragStart={(event) => {
            event.dataTransfer.setData(PANE_DRAG_TYPE, paneId)
            event.dataTransfer.effectAllowed = 'move'
            showDragLabel(event, terminalLabel(pane.title))
            setDraggedPane(paneId)
          }}
          onDragEnd={() => setDraggedPane(null)}
        >
          <span className="pane-heading">
            <PaneAgentStatus pane={pane} />
            <EditableTitle
              className="pane-title"
              value={pane.title}
              maxLength={MAX_TERMINAL_NAME_LENGTH}
              isEditing={isRenaming}
              onEditingChange={setIsRenaming}
              onCommit={(title) => renamePane(tab.id, paneId, title)}
            />
          </span>
          <div className="pane-actions">
            <button type="button" title={`Split right (${splitRightLabel})`} onClick={() => splitPane(tab.id, paneId, 'horizontal')}>
              <Columns2 size={14} />
            </button>
            <button type="button" title={`Split down (${splitDownLabel})`} onClick={() => splitPane(tab.id, paneId, 'vertical')}>
              <Rows2 size={14} />
            </button>
            <button type="button" title="Move to its own tab" onClick={() => movePaneToNewTab(tab.id, paneId)}>
              <SquareArrowOutUpRight size={14} />
            </button>
            <button type="button" title={`Close pane (${closePaneLabel})`} onClick={() => requestClosePane(tab.id, paneId)}>
              <X size={14} />
            </button>
          </div>
        </div>
      )}
      <TerminalView
        paneId={paneId}
        cwd={pane.cwd}
        accounts={pane.accounts}
        startCommand={pane.startCommand}
        startsAgent={isAgentCommand(pane.startCommand, launchers, registry)}
        isVisible={isVisible}
        isFocusTarget={isFocusedSide && tab.focusedPaneId === paneId}
      />
    </div>
  )
}
