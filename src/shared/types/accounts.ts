export type ProviderId = 'claude' | 'codex'

export interface DetectedAccount {
  id: string
  provider: ProviderId
  configDir: string
  label: string
  isSystemDefault: boolean
}

export interface AccountRef {
  provider: ProviderId
  configDir: string
}

export interface UsageWindow {
  percentUsed: number
  resetsAt: number
}

export interface AccountUsage {
  fiveHour: UsageWindow | null
  weekly: UsageWindow | null
  errorMessage: string | null
  hasCheckFailed?: boolean
}
