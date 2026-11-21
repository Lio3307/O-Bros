export interface ProjectFolder {
  name: string
  path: string
  branch: string | null
}

export interface RepositoryEntry {
  name: string
  path: string
  branch: string
  relativePath: string
}

export interface ProjectRoot {
  name: string
  path: string
  branch: string | null
  folders: ProjectFolder[]
  isMissing: boolean
}

export type AddRootOutcome = 'added' | 'cancelled' | 'already-added' | 'not-a-folder'

export interface RelocateRootResult {
  roots: ProjectRoot[]
  newPath: string | null
}

export interface AddRootResult {
  roots: ProjectRoot[]
  outcome: AddRootOutcome
  matchedRootPath: string | null
  chosenPath: string | null
}

export interface ScriptEntry {
  name: string
  command: string
}

export interface ProjectScripts {
  packageManager: string
  scripts: ScriptEntry[]
}
