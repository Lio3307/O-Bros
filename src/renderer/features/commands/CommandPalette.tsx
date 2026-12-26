import { PickerDialog } from '../../ui/molecules/PickerDialog'
import { useMemo, useState } from 'react'
import { searchCommands } from '../../../shared/commandSearch'
import { formatShortcut } from '../../../shared/shortcuts'
import { useLayoutStore } from '../../state/layoutStore'
import { isMacPlatform, useShortcutsStore } from '../../state/shortcutsStore'
import './commands.css'
import { ALL_COMMANDS } from './allCommands'
import type { AppCommand } from './commandTypes'

export function CommandPalette() {
  const closeCommandPalette = useLayoutStore((state) => state.closeCommandPalette)
  const shortcuts = useShortcutsStore((state) => state.shortcuts)
  const [query, setQuery] = useState('')

  const matches = useMemo(() => searchCommands(ALL_COMMANDS, query), [query])

  function shortcutLabelOf(command: AppCommand): string {
    if (command.shortcutAction !== undefined) {
      return formatShortcut(shortcuts[command.shortcutAction], isMacPlatform())
    }
    return command.shortcutText ?? ''
  }

  function run(command: AppCommand): void {
    closeCommandPalette()
    void Promise.resolve(command.run())
  }

  return (
    <PickerDialog
      label="Commands"
      placeholder="Type a command, for example: split, push, agents"
      query={query}
      onQueryChange={setQuery}
      items={matches}
      keyOf={(command) => command.id}
      onPick={run}
      onClose={closeCommandPalette}
      emptyText="No command matches."
      renderItem={(command) => (
        <>
          <span className="command-group">{command.group}</span>
          <span className="quick-open-name">{command.title}</span>
          <span className="quick-open-path command-shortcut">{shortcutLabelOf(command)}</span>
        </>
      )}
    />
  )
}
