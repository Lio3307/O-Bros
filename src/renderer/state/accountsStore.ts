import { create } from 'zustand'
import { accountToRef } from '../../shared/accounts'
import { isRecord } from '../../shared/isRecord'
import { ACCOUNT_PROVIDER_IDS } from '../../shared/planProviders'
import type { AccountRef, DetectedAccount, ProviderId } from '../../shared/types'
import { readStoredJson, writeStoredJson } from './browserStorage'

const ACTIVE_ACCOUNTS_KEY = 'o-bros.activeAccounts'

type ActiveAccountIds = Partial<Record<ProviderId, string>>

interface AccountsState {
  accounts: DetectedAccount[]
  activeAccountIdByProvider: ActiveAccountIds
  rescan: () => Promise<void>
  selectAccount: (account: DetectedAccount) => void
}

function loadActiveAccountIds(): ActiveAccountIds {
  const saved = readStoredJson(ACTIVE_ACCOUNTS_KEY)
  if (!isRecord(saved)) {
    return {}
  }
  return Object.fromEntries(ACCOUNT_PROVIDER_IDS.flatMap((provider) => (typeof saved[provider] === 'string' ? [[provider, saved[provider]]] : [])))
}

export const useAccountsStore = create<AccountsState>()((set, get) => ({
  accounts: [],
  activeAccountIdByProvider: loadActiveAccountIds(),

  rescan: async () => {
    const accounts = await window.api.accounts.scan()
    set({ accounts })
  },

  selectAccount: ({ provider, id, isSystemDefault }) => {
    const activeAccountIdByProvider = { ...get().activeAccountIdByProvider, [provider]: isSystemDefault ? undefined : id }
    writeStoredJson(ACTIVE_ACCOUNTS_KEY, activeAccountIdByProvider)
    set({ activeAccountIdByProvider })
  }
}))

export function selectActiveAccount(state: AccountsState, provider: ProviderId): DetectedAccount | null {
  const providerAccounts = state.accounts.filter((account) => account.provider === provider)
  const activeId = state.activeAccountIdByProvider[provider]
  return (
    providerAccounts.find((account) => account.id === activeId) ??
    providerAccounts.find((account) => account.isSystemDefault) ??
    providerAccounts[0] ??
    null
  )
}

function activeAccountRef(provider: ProviderId): AccountRef | null {
  const state = useAccountsStore.getState()
  const savedId = state.activeAccountIdByProvider[provider]
  const isBeforeFirstScan = state.accounts.length === 0
  return isBeforeFirstScan && savedId !== undefined ? { provider, configDir: savedId } : accountToRef(selectActiveAccount(state, provider))
}

export function activeAccountRefs(): AccountRef[] {
  return ACCOUNT_PROVIDER_IDS.map(activeAccountRef).filter((account) => account !== null)
}
