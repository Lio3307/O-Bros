import { threadOfSession } from '../../../shared/historyThreads'
import { useHistoryStore } from '../../state/historyStore'

export function SessionTitle({ sessionId, title }: { sessionId: string; title: string }) {
  const threadTitle = useHistoryStore((state) => {
    const thread = threadOfSession(state.threads, sessionId)
    return thread === null || thread.parts[0]?.sessionId === sessionId ? null : thread.title
  })
  return <>{threadTitle === null ? title : `Continued: ${threadTitle}`}</>
}
