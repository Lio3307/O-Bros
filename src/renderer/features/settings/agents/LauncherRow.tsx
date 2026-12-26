import { Switch } from '../../../ui/atoms/Switch'
import { KeyRound, Trash2 } from 'lucide-react'
import type { AgentLauncher } from '../../../../shared/agentLaunchers'
import { useAgentLaunchersStore } from '../../../state/agentLaunchersStore'
import { useCustomProvidersStore } from '../../../state/customProvidersStore'
import { Combobox } from '../../../ui/molecules/Combobox'
import { AgentIcon } from '../../../ui/organisms/AgentIcon'
import { AgentUsageNote } from '../../../ui/organisms/AgentUsageNote'
import { AgentStatusBadge } from '../../../ui/organisms/AgentStatusBadge'
import { Button } from '../../../ui/atoms/Button'

const NORMAL_LOGIN = 'normal-login'
const NORMAL_LOGIN_LABEL = 'Normal login'

interface LauncherRowProps {
  launcher: AgentLauncher
  isShown: boolean
  canShowMore: boolean
}

export function LauncherRow({ launcher, isShown, canShowMore }: LauncherRowProps) {
  const update = useAgentLaunchersStore((state) => state.update)
  const remove = useAgentLaunchersStore((state) => state.remove)
  const toggleShown = useAgentLaunchersStore((state) => state.toggleShown)
  const providers = useCustomProvidersStore((state) => state.providers)
  const chosenProvider = providers.find((provider) => provider.id === launcher.providerId) ?? null
  const hint = isShown || canShowMore ? 'Show as a button in Projects' : 'Two buttons fit. Hide another first.'

  return (
    <div className="table-row">
      <span className="agent-icon">
        <AgentIcon command={launcher.command} />
      </span>
      <label className="agent-show" title={hint}>
        <Switch
          isOn={isShown}
          disabled={!isShown && !canShowMore}
          onChange={() => toggleShown(launcher.id)}
        />
        Show
      </label>
      <input
        className="field field-prefix"
        placeholder="Button name"
        value={launcher.name}
        onChange={(event) => update(launcher.id, { name: event.target.value })}
      />
      <input
        className="field field-command"
        placeholder="Command, for example opencode"
        spellCheck={false}
        value={launcher.command}
        onChange={(event) => update(launcher.id, { command: event.target.value })}
      />
      {(providers.length > 0 || launcher.providerId != null) && (
        <Combobox
          className="launcher-provider"
          searchPlaceholder="Find a provider"
          noMatchText="No provider matches that."
          title="Which model provider this agent starts with"
          icon={<KeyRound size={14} />}
          label={chosenProvider?.name ?? NORMAL_LOGIN_LABEL}
          value={chosenProvider?.id ?? NORMAL_LOGIN}
          loadOptions={() => [
            { value: NORMAL_LOGIN, label: NORMAL_LOGIN_LABEL, hint: 'its own login' },
            ...providers.map((provider) => ({ value: provider.id, label: provider.name, hint: provider.modelId }))
          ]}
          onChange={(value) => update(launcher.id, { providerId: value === NORMAL_LOGIN ? null : value })}
        />
      )}
      <span className="agent-status-cell">
        <AgentStatusBadge command={launcher.command} />
        <AgentUsageNote command={launcher.command} />
      </span>
      <Button variant="remove" title="Remove" onClick={() => remove(launcher.id)}>
        <Trash2 size={14} />
      </Button>
    </div>
  )
}
