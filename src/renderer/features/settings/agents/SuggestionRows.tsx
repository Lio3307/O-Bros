import { RowText } from '../../../ui/molecules/RowText'
import { Plus } from 'lucide-react'
import type { AgentSuggestion } from '../../../../shared/acpRegistry'
import { shortAgentName } from '../../../../shared/agentLaunchers'
import { useAgentLaunchersStore } from '../../../state/agentLaunchersStore'
import { AgentIcon } from '../../../ui/organisms/AgentIcon'
import { AgentUsageNote } from '../../../ui/organisms/AgentUsageNote'
import { AgentStatusBadge } from '../../../ui/organisms/AgentStatusBadge'
import { Button } from '../../../ui/atoms/Button'

export function SuggestionRows({ suggestions }: { suggestions: AgentSuggestion[] }) {
  const add = useAgentLaunchersStore((state) => state.add)

  return (
    <div className="table">
      {suggestions.map((suggestion) => (
        <div key={suggestion.command} className="table-row">
          <RowText>
            <span className="agent-name">
              <AgentIcon command={suggestion.command} /> {suggestion.name}
            </span>
            <span className="muted mono">{suggestion.command}</span>
          </RowText>
          <span className="agent-status-cell">
            <AgentStatusBadge command={suggestion.command} />
            <AgentUsageNote command={suggestion.command} />
          </span>
          <Button variant="outline" onClick={() => add(shortAgentName(suggestion.name), suggestion.command)}>
            <Plus size={14} /> Add
          </Button>
        </div>
      ))}
    </div>
  )
}
