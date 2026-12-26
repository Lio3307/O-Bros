import type { AccountRef, DetectedAccount } from './types'

export function accountToRef(account: DetectedAccount | null): AccountRef | null {
  if (account === null || account.isSystemDefault) {
    return null
  }
  return { provider: account.provider, configDir: account.configDir }
}

export function configDirOf(accounts: AccountRef[], provider: string | null): string | null {
  return accounts.find((account) => account.provider === provider)?.configDir ?? null
}

export function withAccount(accounts: AccountRef[], provider: string, chosen: AccountRef | null): AccountRef[] {
  const others = accounts.filter((account) => account.provider !== provider)
  return chosen === null ? others : [...others, chosen]
}

export function accountNameToShow(accounts: DetectedAccount[], provider: string | null, configDir: string | null): string | null {
  const ofProvider = accounts.filter((account) => account.provider === provider)
  if (ofProvider.length < 2) {
    return null
  }
  return ofProvider.find((account) => (configDir === null ? account.isSystemDefault : account.configDir === configDir))?.label ?? null
}
