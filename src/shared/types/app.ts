export type UpdateState = 'unavailable' | 'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'ready' | 'failed'

export interface UpdateStatus {
  state: UpdateState
  currentVersion: string
  latestVersion: string | null
  percent: number
  message: string | null
}

export interface OpenedBackupFile {
  fileName: string
  text: string
}
