import { create } from 'zustand'
import { providerOfCommand } from '../../shared/agentLaunchers'
import type { AccountRef, LastConversation, ProviderId } from '../../shared/types'
import { isTerminalTab, type WorkspaceTab } from './workspaceStore'

export interface RestoreOffer {
  paneId: string
  agentCommand: string
  cwd: string
  account: AccountRef | null
  provider: ProviderId | null
  since: number
  conversation: LastConversation | null
  isLooking: boolean
}

interface RestoreOffersState {
  offers: Record<string, RestoreOffer>
  offerFor: (tabs: WorkspaceTab[]) => Promise<void>
  dismiss: (paneId: string) => void
}

function offersOf(tabs: WorkspaceTab[]): RestoreOffer[] {
  return tabs.filter(isTerminalTab).flatMap((tab) =>
    Object.values(tab.panes).flatMap((pane) => {
      if (pane.agentCommand === null || pane.cwd === null) {
        return []
      }
      const provider = providerOfCommand(pane.agentCommand)
      return [
        {
          paneId: pane.id,
          agentCommand: pane.agentCommand,
          cwd: pane.cwd,
          account: pane.account,
          provider,
          since: tab.createdAt,
          conversation: null,
          isLooking: provider !== null
        }
      ]
    })
  )
}

export const useRestoreOffersStore = create<RestoreOffersState>()((set, get) => ({
  offers: {},

  offerFor: async (tabs) => {
    const offers = offersOf(tabs)
    set({ offers: Object.fromEntries(offers.map((offer) => [offer.paneId, offer])) })
    const claimedIds: string[] = []
    for (const offer of offers) {
      if (offer.provider === null) {
        continue
      }
      const conversation = await window.api.history.lastConversation(offer.provider, offer.cwd, offer.since, claimedIds).catch(() => null)
      if (conversation !== null) {
        claimedIds.push(conversation.sessionId)
      }
      const current = get().offers[offer.paneId]
      if (current !== undefined) {
        set({ offers: { ...get().offers, [offer.paneId]: { ...current, conversation, isLooking: false } } })
      }
    }
  },

  dismiss: (paneId) => {
    const { [paneId]: _dismissed, ...rest } = get().offers
    set({ offers: rest })
  }
}))
