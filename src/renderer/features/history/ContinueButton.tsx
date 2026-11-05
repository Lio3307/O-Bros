import { Forward } from 'lucide-react'
import type { ProviderId, SessionSummary } from '../../../shared/types'
import { useContinueDialogStore } from '../../state/continueDialogStore'
import { Button } from '../../ui/Button'

const CONTINUE_LABEL = 'Continue in another agent'

function continuableProviderOf(session: SessionSummary): ProviderId | null {
  return session.provider === 'claude' || session.provider === 'codex' ? session.provider : null
}

export function ContinueButton({ session, isLabelled = false }: { session: SessionSummary; isLabelled?: boolean }) {
  const openDialog = useContinueDialogStore((state) => state.open)
  const provider = continuableProviderOf(session)
  if (provider === null) {
    return null
  }

  function open(from: ProviderId): void {
    openDialog({
      sessionFilePath: session.filePath,
      sessionId: session.sessionId,
      title: session.title,
      folder: session.projectPath,
      provider: from
    })
  }

  return isLabelled ? (
    <Button variant="outline" onClick={() => open(provider)}>
      <Forward size={14} /> {CONTINUE_LABEL}
    </Button>
  ) : (
    <button type="button" className="icon-button icon-button-small hover-positive" title={CONTINUE_LABEL} onClick={() => open(provider)}>
      <Forward size={14} />
    </button>
  )
}
