import { watchForFreezes } from '../shared/freezeWatch'

const JUST_RETURNED_MS = 30_000

export function startFreezeReporter(): void {
  let returnedAt: number | null = null
  const watch = watchForFreezes((stoppedMs) => {
    if (document.hidden) {
      return
    }
    const sinceReturnMs = returnedAt === null ? null : Math.max(0, Date.now() - stoppedMs - returnedAt)
    window.api.app.reportFreeze(stoppedMs, sinceReturnMs !== null && sinceReturnMs < JUST_RETURNED_MS ? sinceReturnMs : null)
  })
  window.addEventListener('focus', () => {
    returnedAt = Date.now()
  })
  document.addEventListener('visibilitychange', watch.forgetPause)
}
