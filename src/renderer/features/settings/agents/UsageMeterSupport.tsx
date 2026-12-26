import { buildAgentSuggestions, type AcpAgent } from '../../../../shared/acpRegistry'
import { agentsWithoutMeter, PLAN_PROVIDERS } from '../../../../shared/planProviders'
import { usageSupportFor } from '../../../../shared/usageSupport'
import { useUsageStore } from '../../../state/usageStore'
import { AgentIcon } from '../../../ui/organisms/AgentIcon'
import { Chip } from '../../../ui/molecules/Chip'
import { MoreDetails } from '../../../ui/molecules/MoreDetails'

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
      <Chip tone={hasMeter ? 'success' : 'neutral'}>{hasMeter ? 'Supported' : 'No meter'}</Chip>
    </div>
  )
}

export interface UsageMeterSupportProps {
  commands: string[] | null
  registry: AcpAgent[]
}

export function UsageMeterSupport({ commands, registry }: UsageMeterSupportProps) {
  const facts = useUsageStore((state) => state.facts)
  const withoutMeter = agentsWithoutMeter(buildAgentSuggestions(registry, commands ?? [], []))

  return (
    <MoreDetails label="Which agents are supported?">
      <div className="plan-limit-list">
        {PLAN_PROVIDERS.map((provider) => (
          <SupportRow key={provider.id} command={provider.logoCommand} name={provider.name} detail={`Limits: ${provider.limits}. Needs ${provider.needs}`} hasMeter />
        ))}
        {facts !== null &&
          withoutMeter.map((agent) => (
            <SupportRow key={agent.command} command={agent.command} name={agent.name} detail={usageSupportFor(agent.command, facts).detail} hasMeter={false} />
          ))}
      </div>
    </MoreDetails>
  )
}
