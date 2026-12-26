import { pluralize } from '../../../shared/pluralize'
import { useConfirmStore } from '../../state/confirmStore'
import { Button } from '../atoms/Button'
import { Modal } from '../molecules/Modal'

export function ConfirmHost() {
  const options = useConfirmStore((state) => state.options)
  const questionId = useConfirmStore((state) => state.questionId)
  const waitingCount = useConfirmStore((state) => state.waitingCount)
  const answer = useConfirmStore((state) => state.answer)

  if (options === null) {
    return null
  }
  return (
    <Modal
      key={questionId}
      title={options.title}
      onEscape={() => answer(false)}
      actions={
        <>
          <Button variant="outline" autoFocus onClick={() => answer(false)}>
            {options.cancelLabel ?? 'Cancel'}
          </Button>
          <Button variant={options.tone ?? 'primary'} onClick={() => answer(true)}>
            {options.confirmLabel}
          </Button>
        </>
      }
    >
      <p className="muted confirm-message">{options.message}</p>
      {waitingCount > 0 && <p className="confirm-waiting">{pluralize(waitingCount, 'more question is', 'more questions are')} waiting after this one.</p>}
    </Modal>
  )
}
