import { describe, expect, it } from 'vitest'
import { describeNoticeGroup, describePaneNotice } from './paneNoticeText'

describe('describePaneNotice', () => {
  it('names who finished in the title and where in the body', () => {
    const notice = describePaneNotice('finished', { agentLabel: 'Gemini', folderName: 'nia', customTabTitle: null, paneTitle: null })
    expect(notice.title).toBe('Gemini finished its reply')
    expect(notice.body).toContain('In nia.')
  })

  it('says command when no agent runs in the terminal', () => {
    const source = { agentLabel: null, folderName: 'nia', customTabTitle: null, paneTitle: null }
    expect(describePaneNotice('finished', source).title).toBe('Command finished')
    expect(describePaneNotice('asking', source).title).toBe('A command is asking you a question')
  })

  it('adds the tab name the user gave it, to tell tabs of one folder apart', () => {
    const notice = describePaneNotice('asking', { agentLabel: 'Gemini', folderName: 'nia', customTabTitle: 'login bug', paneTitle: null })
    expect(notice.body).toContain('In nia, tab "login bug".')
  })

  it('puts the pane name in the title, to tell two panes of the same agent apart', () => {
    const source = { agentLabel: 'Gemini', folderName: 'nia', customTabTitle: null, paneTitle: 'Terminal 2' }
    expect(describePaneNotice('finished', source).title).toBe('Gemini finished its reply: Terminal 2')
    expect(describePaneNotice('asking', source).title).toBe('Gemini is asking you a question: Terminal 2')
    expect(describePaneNotice('finished', { ...source, agentLabel: null }).title).toBe('Command finished: Terminal 2')
    expect(describePaneNotice('finished', source).body).not.toContain('Terminal 2')
  })

  it('lists up to three notices of a group and counts the rest', () => {
    expect(describeNoticeGroup(['Gemini finished its reply'])).toEqual({ title: '1 more terminal needs you', body: 'Gemini finished its reply' })
    const group = describeNoticeGroup(['A', 'B', 'C', 'D', 'E'])
    expect(group.title).toBe('5 more terminals need you')
    expect(group.body).toBe('A\nB\nC\nand 2 more')
  })
})
