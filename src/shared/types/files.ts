export interface DirectoryEntry {
  name: string
  path: string
  isDirectory: boolean
  hasChildren: boolean
}

export type SearchMode = 'names' | 'contents'

export interface SearchRequest {
  root: string
  query: string
  mode: SearchMode
}

export interface ImageFile {
  dataUrl: string
  size: number
}

export interface SearchHit {
  name: string
  path: string
}

export type EntryKind = 'file' | 'folder'

export interface CreateEntryRequest {
  parentPath: string
  name: string
  kind: EntryKind
}

export interface RenameEntryRequest {
  path: string
  newName: string
}

export interface MoveEntryRequest {
  path: string
  targetFolder: string
}
