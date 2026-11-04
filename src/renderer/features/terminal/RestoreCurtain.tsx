import { History, Play, SquareTerminal } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { agentLabelOf } from '../../../shared/agentLaunchers'
import { resumeCommandFor } from '../../../shared/resumeCommand'
import { formatAge } from '../../../shared/time'
import { useAgentLaunchersStore } from '../../state/agentLaunchersStore'
import { useRestoreOffersStore, type RestoreOffer } from '../../state/restoreOffersStore'
import { AgentIcon } from '../../ui/AgentIcon'
import { Button } from '../../ui/Button'
import { LoadingText } from '../../ui/LoadingText'
import './restoreCurtain.css'

const LEAVE_MS = 260
const ICON_SIZE = 14

function resumeCommandOf(offer: RestoreOffer): string | null {
  return offer.provider === null || offer.conversation === null ? null : resumeCommandFor(offer.provider, offer.conversation.sessionId)
}

function CurtainText({ offer, agentName }: { offer: RestoreOffer; agentName: string }) {
  if (offer.isLooking) {
    return <LoadingText text="Looking for the last conversation…" size={12} />
  }
  if (offer.conversation !== null) {
    return (
      <span className="restore-curtain-conversation" title={offer.conversation.title}>
        <span className="restore-curtain-quote">“{offer.conversation.title}”</span>
        <span className="muted">Last active {formatAge(offer.conversation.lastActiveAt, Date.now())}</span>
      </span>
    )
  }
  const reason =
    offer.provider === null
      ? `${agentName} keeps its own conversations. Start it again and use its own resume command.`
      : `O-BROS did not find a saved ${agentName} conversation for this terminal.`
  return <span className="muted restore-curtain-detail">{reason}</span>
}

export function RestoreCurtain({ paneId, isStarting, isVisible }: { paneId: string; isStarting: boolean; isVisible: boolean }) {
  const offer = useRestoreOffersStore((state) => state.offers[paneId])
  const dismiss = useRestoreOffersStore((state) => state.dismiss)
  const launchers = useAgentLaunchersStore((state) => state.launchers)
  const [isLeaving, setIsLeaving] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isVisible && !isStarting) {
      boxRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    }
  }, [isVisible, isStarting, offer?.isLooking])

  if (offer === undefined) {
    return null
  }
  const agentName = agentLabelOf(offer.agentCommand, launchers)
  const resumeCommand = resumeCommandOf(offer)
  const isBusy = isStarting || offer.isLooking || isLeaving

  function leave(command: string | null): void {
    setIsLeaving(true)
    window.setTimeout(() => {
      if (command !== null) {
        window.api.pty.input(paneId, `${command}\r`)
      }
      dismiss(paneId)
    }, LEAVE_MS)
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && !isLeaving) {
      event.stopPropagation()
      leave(null)
    }
  }

  return (
    <div className={isLeaving ? 'restore-curtain restore-curtain-leaving' : 'restore-curtain'} role="region" aria-label={`Restore ${agentName}`} onKeyDown={handleKeyDown}>
      <div className="restore-curtain-box" ref={boxRef}>
        <span className="restore-curtain-agent">
          <AgentIcon command={offer.agentCommand} size={18} />
          <span className="restore-curtain-title">{agentName} was open here</span>
        </span>
        <CurtainText offer={offer} agentName={agentName} />
        <div className="restore-curtain-actions">
          {resumeCommand !== null ? (
            <Button variant="primary" disabled={isBusy} title={resumeCommand} onClick={() => leave(resumeCommand)}>
              <History size={ICON_SIZE} /> Resume conversation
            </Button>
          ) : null}
          <Button
            variant={resumeCommand === null ? 'primary' : 'outline'}
            disabled={isBusy}
            title={offer.agentCommand}
            onClick={() => leave(offer.agentCommand)}
          >
            <Play size={ICON_SIZE} /> {resumeCommand === null ? `Start ${agentName}` : 'Start new'}
          </Button>
          <Button variant="outline" disabled={isLeaving} title="Keep a plain terminal (Esc)" onClick={() => leave(null)}>
            <SquareTerminal size={ICON_SIZE} /> Just the terminal
          </Button>
        </div>
        {isStarting && <span className="muted restore-curtain-detail">Starting the terminal…</span>}
      </div>
    </div>
  )
}
