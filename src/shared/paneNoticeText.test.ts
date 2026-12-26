import { describe, expect, it } from 'vitest'
import { describeNoticeGroup, describePaneNotice } from './paneNoticeText'

const source = { agentLabel: 'Gemini', terminalName: 'login bug', folder: 'E:\\work\\nia' }

describe('describePaneNotice', () => {
  it('says which agent, in which terminal and in which folder', () => {
    expect(describePaneNotice('finished', source)).toEqual({
      title: 'Gemini finished its reply',
      body: 'login bug\nE:\\work\\nia',
      summary: 'Gemini finished its reply: login bug (nia)'
    })
    expect(describePaneNotice('asking', source).title).toBe('Gemini is asking you a question')
  })

  it('names the home folder when the terminal has no folder of its own', () => {
    expect(describePaneNotice('finished', { ...source, folder: null }).body).toBe('login bug\nHome folder')
  })
})

it('lists up to three notices of a group and counts the rest', () => {
  expect(describeNoticeGroup(['Gemini finished its reply: a (nia)'])).toEqual({ title: '1 more agent needs you', body: 'Gemini finished its reply: a (nia)' })
  expect(describeNoticeGroup(['A', 'B', 'C', 'D', 'E'])).toEqual({ title: '5 more agents need you', body: 'A\nB\nC\nand 2 more' })
})
