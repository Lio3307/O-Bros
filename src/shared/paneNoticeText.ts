import { lastPathSegment } from './paths'
import { pluralize } from './pluralize'

export type PaneNotice = 'finished' | 'asking'

export interface PaneNoticeSource {
  agentLabel: string
  terminalName: string
  folder: string | null
}

export interface NoticeText {
  title: string
  body: string
  summary: string
}

const HOME_FOLDER = 'Home folder'

const WHAT_HAPPENED: Record<PaneNotice, string> = {
  finished: 'finished its reply',
  asking: 'is asking you a question'
}

export function noticeText(title: string, name: string, folder: string | null): NoticeText {
  const folderName = folder === null ? HOME_FOLDER : lastPathSegment(folder)
  return { title, body: `${name}\n${folder ?? HOME_FOLDER}`, summary: `${title}: ${name} (${folderName})` }
}

export function describePaneNotice(notice: PaneNotice, { agentLabel, terminalName, folder }: PaneNoticeSource): NoticeText {
  return noticeText(`${agentLabel} ${WHAT_HAPPENED[notice]}`, terminalName, folder)
}

const LISTED_NOTICES = 3

export function describeNoticeGroup(summaries: string[]): { title: string; body: string } {
  const listed = summaries.slice(0, LISTED_NOTICES)
  const unlisted = summaries.length - listed.length
  const lines = unlisted > 0 ? [...listed, `and ${unlisted} more`] : listed
  return { title: `${pluralize(summaries.length, 'more agent needs', 'more agents need')} you`, body: lines.join('\n') }
}
