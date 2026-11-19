import { isHexColor } from '../../shared/hexColor'
import { isRecord } from '../../shared/isRecord'
import { readStoredJson, writeStoredJson } from '../state/browserStorage'

const STARTUP_COLORS_KEY = 'o-bros.startupColors'

export interface StartupColors {
  background: string
  text: string
  muted: string
  accent: string
  track: string
}

const VARIABLE_BY_COLOR: Record<keyof StartupColors, string> = {
  background: '--startup-background',
  text: '--startup-text',
  muted: '--startup-muted',
  accent: '--startup-accent',
  track: '--startup-track'
}

export function rememberStartupColors(colors: StartupColors): void {
  writeStoredJson(STARTUP_COLORS_KEY, colors)
}

export function applyRememberedStartupColors(): void {
  const saved = readStoredJson(STARTUP_COLORS_KEY)
  if (!isRecord(saved)) {
    return
  }
  for (const [name, variable] of Object.entries(VARIABLE_BY_COLOR)) {
    const color = saved[name]
    if (isHexColor(color)) {
      document.documentElement.style.setProperty(variable, color)
    }
  }
}
