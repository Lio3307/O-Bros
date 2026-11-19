import { pluralize } from './pluralize'

export type PaneNotice = 'finished' | 'asking'

export interface PaneNoticeSource {
  agentLabel: string | null
  folderName: string
  customTabTitle: string | null
  paneTitle: string | null
}

export function describePaneNotice(notice: PaneNotice, source: PaneNoticeSource): { title: string; body: string } {
  const { agentLabel, folderName, customTabTitle, paneTitle } = source
  const tabPart = customTabTitle === null ? '' : `, tab "${customTabTitle}"`
  const place = `In ${folderName}${tabPart}.`
  const titleEnding = paneTitle === null ? '' : `: ${paneTitle}`
  if (notice === 'asking') {
    return {
      title: `${agentLabel === null ? 'A command' : agentLabel} is asking you a question${titleEnding}`,
      body: `${place} It needs your answer to go on.`
    }
  }
  return agentLabel === null
    ? { title: `Command finished${titleEnding}`, body: `${place} Click to see the result.` }
    : { title: `${agentLabel} finished its reply${titleEnding}`, body: `${place} It is waiting for your next message.` }
}

const LISTED_NOTICES = 3

export function describeNoticeGroup(titles: string[]): { title: string; body: string } {
  const listed = titles.slice(0, LISTED_NOTICES)
  const unlisted = titles.length - listed.length
  const lines = unlisted > 0 ? [...listed, `and ${unlisted} more`] : listed
  return { title: `${pluralize(titles.length, 'more terminal needs', 'more terminals need')} you`, body: lines.join('\n') }
}
