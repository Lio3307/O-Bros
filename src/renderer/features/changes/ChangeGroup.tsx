import { Minus, Plus, Undo2 } from 'lucide-react'
import type { GitFileChange } from '../../../shared/types'
import { useChangesStore } from '../../state/changesStore'
import { askToConfirm } from '../../state/confirmStore'
import { Button } from '../../ui/atoms/Button'
import { ShowMoreRow } from '../../ui/molecules/ShowMoreRow'
import { LIST_BATCH_SIZE, useListBatch } from '../../ui/helpers/useListBatch'
import { ChangeRowButton } from './ChangeRowButton'

const kindMark: Record<GitFileChange['kind'], string> = {
  modified: 'M',
  added: 'A',
  deleted: 'D',
  renamed: 'R',
  untracked: 'U',
  conflicted: '!'
}

interface ChangeGroupProps {
  title: string
  changes: GitFileChange[]
  repoPath: string
}

async function confirmDiscard(change: GitFileChange): Promise<boolean> {
  const isUntracked = change.kind === 'untracked'
  return askToConfirm({
    title: 'Discard changes?',
    message: isUntracked
      ? `"${change.path}" is a new file. It moves to the Recycle Bin or Trash.`
      : `Your edits to "${change.path}" are removed and cannot be restored.`,
    confirmLabel: 'Discard',
    tone: 'danger'
  })
}

async function discardAfterConfirm(repoPath: string, change: GitFileChange): Promise<void> {
  if (await confirmDiscard(change)) {
    await useChangesStore.getState().discard(repoPath, change)
  }
}

export function ChangeGroup({ title, changes, repoPath }: ChangeGroupProps) {
  const selectedChange = useChangesStore((state) => state.selectedChange)
  const isWorking = useChangesStore((state) => state.isWorking)
  const select = useChangesStore((state) => state.select)
  const stage = useChangesStore((state) => state.stage)
  const unstage = useChangesStore((state) => state.unstage)
  const { shown, hiddenCount, showMore } = useListBatch(changes)

  if (changes.length === 0) {
    return null
  }

  const isStagedGroup = changes[0].isStaged
  const allPaths = changes.map((change) => change.path)

  return (
    <section>
      <div className="change-group-header">
        <h3 className="section-label change-group-title">{title}</h3>
        <Button
          variant="link"
          disabled={isWorking}
          onClick={() => (isStagedGroup ? unstage(repoPath, allPaths) : stage(repoPath, allPaths))}
        >
          {isStagedGroup ? 'Unstage all' : 'Stage all'}
        </Button>
      </div>
      {shown.map((change) => {
        const isSelected = selectedChange?.path === change.path && selectedChange.isStaged === change.isStaged
        return (
          <div key={`${change.isStaged}-${change.path}`} className="change-item">
            <ChangeRowButton change={change} mark={kindMark[change.kind]} isSelected={isSelected} onSelect={() => select(change)} />
            <div className="change-actions">
              {!isStagedGroup && (
                <button
                  type="button"
                  title="Discard changes"
                  disabled={isWorking}
                  onClick={() => discardAfterConfirm(repoPath, change)}
                >
                  <Undo2 size={14} />
                </button>
              )}
              <button
                type="button"
                title={isStagedGroup ? 'Unstage' : 'Stage'}
                disabled={isWorking}
                onClick={() => (isStagedGroup ? unstage(repoPath, [change.path]) : stage(repoPath, [change.path]))}
              >
                {isStagedGroup ? <Minus size={14} /> : <Plus size={14} />}
              </button>
            </div>
          </div>
        )
      })}
      <ShowMoreRow nextCount={LIST_BATCH_SIZE} hiddenCount={hiddenCount} onShowMore={showMore} />
    </section>
  )
}
