import { buildAgentSuggestions, type AcpAgent } from '../../../../shared/acpRegistry'
import { agentsWithoutMeter, PLAN_PROVIDERS } from '../../../../shared/planProviders'
import { usageSupportFor } from '../../../../shared/usageSupport'
import { useUsageStore } from '../../../state/usageStore'
import { AgentIcon } from '../../../ui/AgentIcon'
import { Chip } from '../../../ui/Chip'
import { SettingsSection } from '../../../ui/SettingsSection'

interface SupportRowProps {
  command: string
  name: string
  detail: string
  hasMeter: boolean
}

function SupportRow({ command, name, detail, hasMeter }: SupportRowProps) {
  return (
    <div className="plan-limit-row">
      <AgentIcon command={command} size={18} />
      <div className="plan-limit-body">
        <span className="plan-limit-name">{name}</span>
        <span className="plan-limit-state muted">{detail}</span>
      </div>
      <Chip tone={hasMeter ? 'success' : 'neutral'}>{hasMeter ? 'Has a meter' : 'No meter'}</Chip>
    </div>
  )
}

interface UsageMeterSupportProps {
  commands: string[] | null
  registry: AcpAgent[]
}

export function UsageMeterSupport({ commands, registry }: UsageMeterSupportProps) {
  const facts = useUsageStore((state) => state.facts)
  const withoutMeter = facts === null ? [] : agentsWithoutMeter(buildAgentSuggestions(registry, commands ?? [], []))

  return (
    <SettingsSection
      title="Which agents have a usage meter"
      description="Every agent O-BROS can show plan limits for, even if you do not have it, then the other agents on this computer and why they have no meter. An agent without a meter still works normally. API keys and custom providers have no meter."
    >
      <div className="plan-limit-list">
        {PLAN_PROVIDERS.map((provider) => (
          <SupportRow
            key={provider.id}
            command={provider.logoCommand}
            name={provider.name}
            detail={`Shows: ${provider.limits}. Needs: ${provider.needs}`}
            hasMeter
          />
        ))}
        {facts !== null &&
          withoutMeter.map((agent) => (
            <SupportRow key={agent.command} command={agent.command} name={agent.name} detail={usageSupportFor(agent.command, facts).detail} hasMeter={false} />
          ))}
      </div>
    </SettingsSection>
  )
}
