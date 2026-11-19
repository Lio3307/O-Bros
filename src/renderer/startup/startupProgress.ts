const SCREEN_ID = 'startup'
const CREEP_SHARE_PER_FRAME = 0.035
const CREEP_GAP = 2
const FADE_MS = 180

interface ProgressState {
  shown: number
  cap: number
  frame: number | null
}

const state: ProgressState = { shown: 0, cap: 0, frame: null }

function screenElement(): HTMLElement | null {
  return document.getElementById(SCREEN_ID)
}

function paint(): void {
  const screen = screenElement()
  if (screen === null) {
    return
  }
  const percent = Math.floor(state.shown)
  screen.style.setProperty('--startup-progress', `${state.shown / 100}`)
  screen.querySelector('.startup-percent')?.replaceChildren(`${percent}%`)
  screen.querySelector('.startup-bar')?.setAttribute('aria-valuenow', `${percent}`)
}

function creep(): void {
  state.shown += Math.max(0, state.cap - state.shown) * CREEP_SHARE_PER_FRAME
  paint()
  state.frame = state.cap - state.shown > 0.1 ? requestAnimationFrame(creep) : null
}

export function reachStartupStep(label: string, percent: number, nextPercent: number): void {
  state.shown = Math.max(state.shown, percent)
  state.cap = Math.max(state.shown, nextPercent - CREEP_GAP)
  screenElement()?.querySelector('.startup-note')?.replaceChildren(label)
  paint()
  if (state.frame === null) {
    state.frame = requestAnimationFrame(creep)
  }
}

export function finishStartup(): void {
  const screen = screenElement()
  if (state.frame !== null) {
    cancelAnimationFrame(state.frame)
    state.frame = null
  }
  if (screen === null) {
    return
  }
  state.shown = 100
  paint()
  screen.classList.add('startup-done')
  window.setTimeout(() => screen.remove(), FADE_MS)
}
