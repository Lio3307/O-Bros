import { Switch } from '../../../ui/atoms/Switch'
import { isPlanProviderOnComputer, PLAN_PROVIDERS, planUsageRowOf, type PlanProviderInfo, type PlanReadingFacts } from '../../../../shared/planProviders'
import type { ProviderId } from '../../../../shared/types'
import { selectActiveAccount, useAccountsStore } from '../../../state/accountsStore'
import { useInstalledCommandsStore } from '../../../state/installedCommandsStore'
import { useUsageStore } from '../../../state/usageStore'
import { useUsageVisibilityStore } from '../../../state/usageVisibilityStore'
import { AccountsRefreshButton } from '../../../ui/organisms/AccountsRefreshButton'
import { AgentIcon } from '../../../ui/organisms/AgentIcon'
import { SettingsSection } from '../../../ui/molecules/SettingsSection'
import { StatusDot, type StatusTone } from '../../../ui/atoms/StatusDot'
import { listUsageWindows } from '../../../ui/organisms/usageText'
import { UsageMeterSupport, type UsageMeterSupportProps } from './UsageMeterSupport'

const TONE_OF_STATE: Record<ReturnType<typeof planUsageRowOf>['state'], StatusTone> = {
  showing: 'success',
  problem: 'warning',
  unavailable: 'neutral'
}

function useReadingOf(provider: PlanProviderInfo): PlanReadingFacts {
  const account = useAccountsStore((state) => (provider.kind === 'account' ? selectActiveAccount(state, provider.id as ProviderId) : null))
  const accountUsage = useUsageStore((state) => (account === null ? undefined : state.usageByAccountId[account.id]))
  const plan = useUsageStore((state) => state.plans.find((candidate) => candidate.id === provider.id))
  if (provider.kind === 'plan') {
    return { hasNumbers: plan !== undefined && plan.windows.length > 0, errorMessage: plan?.errorMessage ?? null }
  }
  return { hasNumbers: listUsageWindows(accountUsage).length > 0, errorMessage: accountUsage?.errorMessage ?? null }
}

function PlanLimitRow({ provider }: { provider: PlanProviderInfo }) {
  const isHidden = useUsageVisibilityStore((state) => state.hiddenSources.includes(provider.id))
  const toggle = useUsageVisibilityStore((state) => state.toggle)
  const facts = useUsageStore((state) => state.facts)
  const readPlanIds = useUsageStore((state) => state.plans).map((plan) => plan.id)
  const row = planUsageRowOf(provider, facts, readPlanIds, useReadingOf(provider))

  return (
    <div className="plan-limit-row">
      <AgentIcon command={provider.logoCommand} size={18} />
      <div className="plan-limit-body">
        <span className="plan-limit-name">{provider.name}</span>
        <span className="plan-limit-state muted">
          <StatusDot tone={TONE_OF_STATE[row.state]} />
          <span>{row.text}</span>
        </span>
      </div>
      {row.state === 'showing' && (
        <Switch
          aria-label={`Show ${provider.name} in the status bar`}
          title={`Show ${provider.name} in the status bar`}
          isOn={!isHidden}
          onChange={() => toggle(provider.id)}
        />
      )}
    </div>
  )
}

export function UsageVisibility({ commands, registry }: UsageMeterSupportProps) {
  const facts = useUsageStore((state) => state.facts)
  const installedCommands = useInstalledCommandsStore((state) => state.commands) ?? []
  const onComputer = PLAN_PROVIDERS.filter((provider) => isPlanProviderOnComputer(provider, installedCommands, facts))

  return (
    <SettingsSection
      title="Usage meter"
      description="Shows how much of your plan you have used, in the status bar. API keys and custom providers have no meter."
      actions={<AccountsRefreshButton variant="labeled" label="Rescan" />}
    >
      {onComputer.length === 0 && <p className="muted">No agent with a plan O-BROS can read is on this computer.</p>}
      {onComputer.length > 0 && (
        <div className="plan-limit-list">
          {onComputer.map((provider) => (
            <PlanLimitRow key={provider.id} provider={provider} />
          ))}
        </div>
      )}
      <UsageMeterSupport commands={commands} registry={registry} />
    </SettingsSection>
  )
}
