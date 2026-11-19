import { describe, expect, it } from 'vitest'
import { askToConfirm, useConfirmStore } from './confirmStore'

const question = (title: string) => ({ title, message: '', confirmLabel: 'Allow' })

describe('confirm questions', () => {
  it('asks questions one after another instead of refusing the earlier one', async () => {
    const first = askToConfirm(question('First'))
    const second = askToConfirm(question('Second'))
    expect(useConfirmStore.getState().options?.title).toBe('First')
    expect(useConfirmStore.getState().waitingCount).toBe(1)

    useConfirmStore.getState().answer(true)
    expect(await first).toBe(true)
    expect(useConfirmStore.getState().options?.title).toBe('Second')

    useConfirmStore.getState().answer(false)
    expect(await second).toBe(false)
    expect(useConfirmStore.getState().options).toBeNull()
  })

  it('withdraws a waiting question without touching the one on screen', async () => {
    const shownOptions = question('Shown')
    const waitingOptions = question('Waiting')
    const shown = askToConfirm(shownOptions)
    const waiting = askToConfirm(waitingOptions)

    useConfirmStore.getState().withdraw(waitingOptions)
    expect(await waiting).toBe(false)
    expect(useConfirmStore.getState().options).toBe(shownOptions)
    expect(useConfirmStore.getState().waitingCount).toBe(0)

    useConfirmStore.getState().withdraw(shownOptions)
    expect(await shown).toBe(false)
    expect(useConfirmStore.getState().options).toBeNull()
  })
})
