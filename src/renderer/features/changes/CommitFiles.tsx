import { lastPathSegment } from '../../../shared/paths'
import type { GitCommit } from '../../../shared/types'
import { useChangesStore } from '../../state/changesStore'
import { useCommitHistoryStore } from '../../state/commitHistoryStore'
import { LineCounts } from './LineCounts'
import { LoadingText } from '../../ui/molecules/LoadingText'
import { ShowMoreRow } from '../../ui/molecules/ShowMoreRow'
import { LIST_BATCH_SIZE, useListBatch } from '../../ui/helpers/useListBatch'

export function CommitFiles({ commit }: { commit: GitCommit }) {
  const files = useCommitHistoryStore((state) => state.filesByHash[commit.hash])
  const selectedCommitFile = useChangesStore((state) => state.selectedCommitFile)
  const selectCommitFile = useChangesStore((state) => state.selectCommitFile)
  const { shown, hiddenCount, showMore } = useListBatch(files ?? [])

  if (files === undefined) {
    return <p className="panel-empty"><LoadingText text="Loading the changed files…" /></p>
  }
  if (files.length === 0) {
    return <p className="panel-empty">No files changed.</p>
  }

  return (
    <div className="commit-files">
      {shown.map((file) => {
        const isSelected = selectedCommitFile?.hash === commit.hash && selectedCommitFile.path === file.path
        return (
          <button
            key={file.path}
            type="button"
            className={isSelected ? 'row row-change row-selected' : 'row row-change'}
            title={file.path}
            onClick={() =>
              selectCommitFile({
                hash: commit.hash,
                path: file.path,
                addedLines: file.addedLines,
                removedLines: file.removedLines
              })
            }
          >
            <span className="change-name">{lastPathSegment(file.path) || file.path}</span>
            <LineCounts addedLines={file.addedLines} removedLines={file.removedLines} />
          </button>
        )
      })}
      <ShowMoreRow nextCount={LIST_BATCH_SIZE} hiddenCount={hiddenCount} onShowMore={showMore} />
    </div>
  )
}
