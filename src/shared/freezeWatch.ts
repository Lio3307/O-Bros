const CHECK_EVERY_MS = 500
const FREEZE_MS = 1000
const LONGER_IS_SLEEP_MS = 60_000

export interface FreezeWatch {
  forgetPause: () => void
  stop: () => void
}

export function watchForFreezes(onFreeze: (stoppedMs: number) => void, onCheck: () => void = () => undefined): FreezeWatch {
  let checkedAt = Date.now()
  const timer = setInterval(() => {
    const now = Date.now()
    const stoppedMs = now - checkedAt - CHECK_EVERY_MS
    checkedAt = now
    if (stoppedMs >= FREEZE_MS && stoppedMs < LONGER_IS_SLEEP_MS) {
      onFreeze(stoppedMs)
    }
    onCheck()
  }, CHECK_EVERY_MS)
  return {
    forgetPause: () => {
      checkedAt = Date.now()
    },
    stop: () => clearInterval(timer)
  }
}
