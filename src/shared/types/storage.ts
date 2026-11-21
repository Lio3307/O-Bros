export type DataLocationKind =
  | 'program'
  | 'appData'
  | 'logs'
  | 'updater'
  | 'claudeSessions'
  | 'codexSessions'
  | 'teamTaskFiles'
  | 'wotSkill'
  | 'agentHistory'
  | 'universalHistory'

export interface DataLocationCopy {
  title: string
  note: string
  command: string
}

export interface DataLocation {
  id: string
  kind: DataLocationKind
  path: string
  accountLabel: string | null
  copy: DataLocationCopy | null
}

export interface ConversationFolder {
  id: string
  title: string
  program: string
  path: string
  movedTo: string | null
  sizeBytes: number
  holdsLogin: boolean
}

export interface ConversationStorage {
  targetFolder: string | null
  folders: ConversationFolder[]
}

export interface DriveSpace {
  root: string
  freeBytes: number
  totalBytes: number
}

export type DiskItemKind = 'conversations' | 'history' | 'app' | 'updates'

export interface DiskItem {
  kind: DiskItemKind
  label: string
  path: string
  bytes: number
}

export interface DiskReport {
  drive: DriveSpace
  items: DiskItem[]
}

export interface ConversationMoveResult {
  isDone: boolean
  message: string
}

export interface StorageReport {
  appCacheBytes: number
  leftoverTempBytes: number
  leftoverTempFolders: number
  teamTaskFileBytes: number
  teamTaskFileCount: number
}
