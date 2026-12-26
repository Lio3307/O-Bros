export interface CommitPaging {
  pageSize: number
  maximum: number
}

export function nextCommitLimit(limit: number, paging: CommitPaging): number {
  return Math.min(limit + paging.pageSize, paging.maximum)
}

export function canShowMoreCommits(commitCount: number, limit: number, paging: CommitPaging): boolean {
  return commitCount >= limit && limit < paging.maximum
}
