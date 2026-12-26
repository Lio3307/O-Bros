import { noticeText } from '../../../shared/paneNoticeText'
import type { TeamMember, WotRendererRequest } from '../../../shared/types'
import { useAgentLaunchersStore } from '../../state/agentLaunchersStore'
import { useLayoutStore } from '../../state/layoutStore'
import { useTeamPolicyStore } from '../../state/teamPolicyStore'
import { useTeamStore } from '../../state/teamStore'
import { toast } from '../../state/toastStore'
import { useTerminalSettingsStore } from '../../state/terminalSettingsStore'
import { useWorkspaceStore } from '../../state/workspaceStore'
import { showGroupedNotice } from '../terminal/noticeGrouping'
import { readTerminalText } from '../terminal/terminalRegistry'
import { confirmAgentGit } from './confirmAgentGit'
import { confirmAgentHost } from './confirmAgentHost'
import { openTeamMember } from './openTeamMember'

async function answerRequest(request: WotRendererRequest): Promise<unknown> {
  if (request.kind === 'confirmGit') {
    return confirmAgentGit(request)
  }
  if (request.kind === 'confirmHost') {
    return confirmAgentHost(request)
  }
  if (request.kind === 'listLaunchers') {
    return useAgentLaunchersStore.getState().launchers
  }
  const screen = readTerminalText(request.memberId, request.lines)
  if (screen === null) {
    throw new Error('The screen of this team member is not ready yet. Try again in a few seconds.')
  }
  return screen
}

function isWatchingMember(member: TeamMember): boolean {
  return useLayoutStore.getState().section === 'projects' && useTeamStore.getState().shownMemberId === member.id && document.hasFocus()
}

function notifyWaiting(member: TeamMember): void {
  showGroupedNotice({
    ...noticeText(`${member.agentName} is asking you a question`, `Team member ${member.name}`, member.cwd),
    open: () => {
      window.focus()
      openTeamMember(member)
    }
  })
}

function receiveMembers(members: TeamMember[]): void {
  const previous = useTeamStore.getState().members
  const shouldNotify = useTerminalSettingsStore.getState().notifyWhenFinished
  for (const member of members) {
    const before = previous.find((candidate) => candidate.id === member.id)
    if (shouldNotify && !isWatchingMember(member) && member.state === 'waiting' && before?.state !== 'waiting') {
      notifyWaiting(member)
    }
  }
  useTeamStore.getState().setMembers(members)
}

export function startTeamBridge(): () => void {
  void window.api.wot.listMembers().then(receiveMembers)
  void useTeamStore.getState().refreshInstalled()
  useTeamPolicyStore.getState().sendToApp()
  const stopNotices = window.api.wot.onNotice((message) => toast.success(message))
  const stopTabWatch = useWorkspaceStore.subscribe((state, previous) => {
    if (state.activeTabId !== previous.activeTabId) {
      useTeamStore.getState().hideMember()
    }
  })
  const stopMembers = window.api.wot.onMembers(receiveMembers)
  const stopRequests = window.api.wot.onRequest(({ requestId, request }) => {
    answerRequest(request)
      .then((answer) => window.api.wot.respond(requestId, answer, null))
      .catch((error: unknown) =>
        window.api.wot.respond(requestId, null, error instanceof Error ? error.message : 'Could not answer.')
      )
  })
  return () => {
    stopMembers()
    stopRequests()
    stopNotices()
    stopTabWatch()
  }
}
