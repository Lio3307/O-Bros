import { clamp } from '../../shared/clamp'
import { create } from 'zustand'
import { readStored, writeStored } from './browserStorage'

const DEFAULT_FONT_SIZE = 13
const MIN_FONT_SIZE = 8
const MAX_FONT_SIZE = 28
const STORAGE_KEY = 'o-bros.terminalFontSize'

interface TerminalFontState {
  fontSize: number
  increase: () => void
  decrease: () => void
  reset: () => void
}

function clampFontSize(size: number): number {
  return clamp(size, MIN_FONT_SIZE, MAX_FONT_SIZE)
}

function loadSavedFontSize(): number {
  const saved = Number(readStored(STORAGE_KEY))
  return saved > 0 ? clampFontSize(saved) : DEFAULT_FONT_SIZE
}

export const useTerminalFontStore = create<TerminalFontState>()((set, get) => {
  function changeTo(size: number): void {
    const fontSize = clampFontSize(size)
    writeStored(STORAGE_KEY, String(fontSize))
    set({ fontSize })
  }

  return {
    fontSize: loadSavedFontSize(),
    increase: () => changeTo(get().fontSize + 1),
    decrease: () => changeTo(get().fontSize - 1),
    reset: () => changeTo(DEFAULT_FONT_SIZE)
  }
})
