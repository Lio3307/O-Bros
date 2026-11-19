import { afterEach, describe, expect, it, vi } from 'vitest'
import { showGroupedNotice } from './noticeGrouping'

const shown: string[] = []

class FakeNotification {
  onclick: (() => void) | null = null
  constructor(title: string, options: { body: string }) {
    shown.push(`${title} | ${options.body}`)
  }
}

const notice = (title: string) => ({ title, body: 'body', open: () => undefined })

describe('grouped system notifications', () => {
  afterEach(() => {
    vi.advanceTimersByTime(60_000)
    vi.useRealTimers()
    vi.unstubAllGlobals()
    shown.length = 0
  })

  it('shows the first notice at once and joins the ones right after it', () => {
    vi.useFakeTimers()
    vi.stubGlobal('Notification', FakeNotification)
    showGroupedNotice(notice('Gemini finished its reply'))
    showGroupedNotice(notice('Command finished'))
    showGroupedNotice(notice('Codex is asking you a question'))
    expect(shown).toEqual(['Gemini finished its reply | body'])

    vi.advanceTimersByTime(4000)
    expect(shown[1]).toBe('2 more terminals need you | Command finished\nCodex is asking you a question')
  })

  it('shows a lone notice after a quiet moment right away', () => {
    vi.useFakeTimers()
    vi.stubGlobal('Notification', FakeNotification)
    showGroupedNotice(notice('First'))
    vi.advanceTimersByTime(8000)
    showGroupedNotice(notice('Later'))
    expect(shown).toEqual(['First | body', 'Later | body'])
  })
})
