import { describeNoticeGroup, type NoticeText } from '../../../shared/paneNoticeText'

const GROUP_WINDOW_MS = 4000

export interface SystemNotice extends NoticeText {
  open: () => void
}

let held: SystemNotice[] = []
let windowTimer: ReturnType<typeof setTimeout> | null = null

function showNow(notice: Omit<SystemNotice, 'summary'>): void {
  try {
    const notification = new Notification(notice.title, { body: notice.body })
    notification.onclick = notice.open
  } catch {
    return
  }
}

function groupOf(notices: SystemNotice[]): Omit<SystemNotice, 'summary'> {
  if (notices.length === 1) {
    return notices[0]
  }
  return { ...describeNoticeGroup(notices.map((notice) => notice.summary)), open: notices[0].open }
}

function closeWindow(): void {
  const notices = held
  held = []
  windowTimer = notices.length === 0 ? null : setTimeout(closeWindow, GROUP_WINDOW_MS)
  if (notices.length > 0) {
    showNow(groupOf(notices))
  }
}

export function showGroupedNotice(notice: SystemNotice): void {
  if (windowTimer !== null) {
    held.push(notice)
    return
  }
  windowTimer = setTimeout(closeWindow, GROUP_WINDOW_MS)
  showNow(notice)
}
