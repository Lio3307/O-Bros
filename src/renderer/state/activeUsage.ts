import type { ProviderId } from '../../shared/types'
import type { KnownUsage } from '../../shared/usageMerge'
import { selectActiveAccount, useAccountsStore } from './accountsStore'
import { useUsageStore } from './usageStore'

export function useActiveUsage(provider: ProviderId | null): KnownUsage | undefined {
  const account = useAccountsStore((state) => (provider === null ? null : selectActiveAccount(state, provider)))
  return useUsageStore((state) => (account === null ? undefined : state.usageByAccountId[account.id]))
}
