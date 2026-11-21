export type FileChangeKind = 'modified' | 'added' | 'deleted' | 'renamed' | 'untracked' | 'conflicted'

export type GitOperationKind = 'merge' | 'rebase' | 'cherryPick' | 'revert'

export interface GitOperation {
  kind: GitOperationKind
  incoming: string | null
}

export type GitConflictSide = 'current' | 'incoming'

export interface GitResolveRequest {
  repoPath: string
  filePath: string
  side: GitConflictSide | null
}

export interface GitFileChange {
  path: string
  kind: FileChangeKind
  isStaged: boolean
  addedLines: number
  removedLines: number
}

export interface GitStatus {
  root: string
  branch: string
  headHash: string | null
  upstream: string | null
  ahead: number
  behind: number
  lastFetchedAt: number | null
  operation: GitOperation | null
  changes: GitFileChange[]
}

export interface GitDiffRequest {
  repoPath: string
  filePath: string
  isStaged: boolean
  isUntracked: boolean
  commitHash?: string
}

export interface GitCommit {
  hash: string
  shortHash: string
  parents: string[]
  author: string
  authoredAt: number
  refs: string[]
  subject: string
}

export interface GitCommitFile {
  path: string
  addedLines: number
  removedLines: number
}

export interface GitLogRequest {
  repoPath: string
  limit: number
  allBranches?: boolean
  branch?: string
}

export interface GitCommitFilesRequest {
  repoPath: string
  hash: string
}

export interface GitPathsRequest {
  repoPath: string
  filePaths: string[]
}

export interface GitCommitRequest {
  repoPath: string
  message: string
}

export interface GitDiscardRequest {
  repoPath: string
  filePath: string
  isUntracked: boolean
}

export interface GitBranchList {
  current: string | null
  branches: string[]
}

export interface GitStashEntry {
  ref: string
  message: string
  createdAt: number
}

export interface GitStashRequest {
  repoPath: string
  message?: string
}

export interface GitStashRefRequest {
  repoPath: string
  ref: string
}

export interface GitCreateBranchRequest {
  repoPath: string
  name: string
}

export interface GitRenameBranchRequest {
  repoPath: string
  from: string
  to: string
}

export interface GitDeleteBranchRequest {
  repoPath: string
  name: string
  force: boolean
}

export interface GitAmendRequest {
  repoPath: string
  message: string
}

export interface GitCheckoutRequest {
  repoPath: string
  branch: string
}

export interface ReviewBaseline {
  repoPath: string
  commit: string
  untrackedPaths: string[]
}

export interface ReviewChange {
  path: string
  kind: FileChangeKind
  addedLines: number
  removedLines: number
}

export interface ReviewFileRequest {
  baseline: ReviewBaseline
  change: ReviewChange
}
