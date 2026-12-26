import { History, Play, SquareTerminal } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { agentLabelOf } from '../../../shared/agentLaunchers'
import { formatAge } from '../../../shared/time'
import { useAgentLaunchersStore } from '../../state/agentLaunchersStore'
import { launchWithChosenId } from '../../state/openTerminal'
import { keepPlainTerminal, rememberConversation, useRestoreOffersStore, type RestoreOffer } from '../../state/restoreOffersStore'
import { AgentIcon } from '../../ui/organisms/AgentIcon'
import { Button } from '../../ui/atoms/Button'
import { LoadingText } from '../../ui/molecules/LoadingText'
import './restoreCurtain.css'

const LEAVE_MS = 260
const ICON_SIZE = 14

type Choice = 'resume' | 'new' | 'plain'

function CurtainText({ offer, agentName }: { offer: RestoreOffer; agentName: string }) {
  if (offer.isLooking) {
    return <LoadingText text="Looking for the last conversation…" size={12} />
  }
  if (offer.kind === 'exact' && offer.conversation !== null) {
    return (
      <span className="restore-curtain-conversation" title={offer.conversation.title}>
        <span className="restore-curtain-quote">“{offer.conversation.title}”</span>
        <span className="muted">Last active {formatAge(offer.conversation.lastActiveAt, Date.now())}</span>
      </span>
    )
  }
  const texts: Record<RestoreOffer['kind'], string> = {
    exact: `Continues the conversation this terminal had.`,
    latest: `${agentName} continues its latest conversation in this folder.`,
    none: `O-BROS did not find a ${agentName} conversation to come back to.`
  }
  return <span className="muted restore-curtain-detail">{texts[offer.kind]}</span>
}

async function commandFor(choice: Choice, offer: RestoreOffer, paneId: string): Promise<string | null> {
  if (choice === 'plain') {
    keepPlainTerminal(paneId)
    return null
  }
  if (choice === 'resume') {
    if (offer.kind === 'exact' && offer.conversation !== null) {
      rememberConversation(paneId, offer.conversation.sessionId)
    }
    return offer.resumeCommand
  }
  const launch = await launchWithChosenId(offer.agentCommand)
  if (launch.conversationId !== undefined) {
    rememberConversation(paneId, launch.conversationId)
  }
  return launch.startCommand
}

export function RestoreCurtain({ paneId, isStarting, isVisible }: { paneId: string; isStarting: boolean; isVisible: boolean }) {
  const offer = useRestoreOffersStore((state) => state.offers[paneId])
  const dismiss = useRestoreOffersStore((state) => state.dismiss)
  const launchers = useAgentLaunchersStore((state) => state.launchers)
  const [isLeaving, setIsLeaving] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const canResume = offer !== undefined && offer.resumeCommand !== null
  const isReady = offer !== undefined && !isStarting && !offer.isLooking

  function choose(choice: Choice): void {
    if (offer === undefined || isLeaving) {
      return
    }
    setIsLeaving(true)
    const command = commandFor(choice, offer, paneId)
    window.setTimeout(() => {
      void command.then((text) => {
        if (text !== null) {
          window.api.pty.input(paneId, `${text}\r`)
        }
        dismiss(paneId)
      })
    }, LEAVE_MS)
  }

  useEffect(() => {
    if (isReady && offer.isAutomatic && canResume) {
      choose('resume')
    }
  })

  useEffect(() => {
    if (isVisible && isReady) {
      boxRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    }
  }, [isVisible, isReady])

  if (offer === undefined) {
    return null
  }
  const agentName = agentLabelOf(offer.agentCommand, launchers)
  const isBusy = !isReady || isLeaving
  const isResumingByItself = offer.isAutomatic && (offer.isLooking || canResume)

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.stopPropagation()
      choose('plain')
    }
  }

  return (
    <div className={isLeaving ? 'restore-curtain restore-curtain-leaving' : 'restore-curtain'} role="region" aria-label={`Restore ${agentName}`} onKeyDown={handleKeyDown}>
      <div className="restore-curtain-box" ref={boxRef}>
        <span className="restore-curtain-agent">
          <AgentIcon command={offer.agentCommand} size={18} />
          <span className="restore-curtain-title">{isResumingByItself ? `Bringing ${agentName} back` : `${agentName} was open here`}</span>
        </span>
        <CurtainText offer={offer} agentName={agentName} />
        {!isResumingByItself && (
          <div className="restore-curtain-actions">
            {canResume && (
              <Button variant="primary" disabled={isBusy} title={offer.resumeCommand ?? undefined} onClick={() => choose('resume')}>
                <History size={ICON_SIZE} /> {offer.kind === 'latest' ? 'Continue latest' : 'Resume conversation'}
              </Button>
            )}
            <Button variant={canResume ? 'outline' : 'primary'} disabled={isBusy} title={offer.agentCommand} onClick={() => choose('new')}>
              <Play size={ICON_SIZE} /> {canResume ? 'Start new' : `Start ${agentName}`}
            </Button>
            <Button variant="outline" disabled={isLeaving} title="Keep a plain terminal (Esc)" onClick={() => choose('plain')}>
              <SquareTerminal size={ICON_SIZE} /> Just the terminal
            </Button>
          </div>
        )}
        {isStarting && <span className="muted restore-curtain-detail">Starting the terminal…</span>}
      </div>
    </div>
  )
}
