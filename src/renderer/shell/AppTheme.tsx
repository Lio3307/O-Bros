import { useEffect, useLayoutEffect, useMemo } from 'react'
import { isHexColor } from '../../shared/hexColor'
import { useSurfaceAlpha } from '../state/appearanceStore'
import { useActiveColorTheme } from '../state/colorThemeStore'
import type { AppColors } from '../theme/colorThemes'
import { appColorsOf, dangerFillOf, isDarkTheme } from '../theme/themeDerivation'
import { rememberStartupColors } from '../startup/startupColors'

const STYLE_ID = 'o-bros-theme'
const CLEAR_COLOR = '#00000000'

const VARIABLE_BY_COLOR: Record<keyof AppColors, string> = {
  terminal: '--color-terminal-solid',
  chrome: '--color-chrome-solid',
  panel: '--color-panel-solid',
  hover: '--color-hover',
  selected: '--color-selected',
  border: '--color-border',
  text: '--color-text',
  muted: '--color-muted',
  faint: '--color-faint',
  strong: '--color-strong',
  accent: '--color-accent',
  success: '--color-success',
  danger: '--color-danger',
  info: '--color-info',
  warning: '--color-warning'
}

function themeRuleOf(colors: AppColors, isDark: boolean): string {
  const declarations = (Object.keys(VARIABLE_BY_COLOR) as (keyof AppColors)[])
    .filter((name) => isHexColor(colors[name]))
    .map((name) => `${VARIABLE_BY_COLOR[name]}: ${colors[name]};`)
  const dangerFill = isHexColor(colors.danger) ? `--color-danger-fill: ${dangerFillOf(colors.danger)};` : ''
  return `:root { ${declarations.join(' ')} ${dangerFill} color-scheme: ${isDark ? 'dark' : 'light'}; }`
}

function themeStyleElement(): HTMLStyleElement {
  const existing = document.getElementById(STYLE_ID)
  if (existing instanceof HTMLStyleElement) {
    return existing
  }
  const created = document.createElement('style')
  created.id = STYLE_ID
  document.head.appendChild(created)
  return created
}

export function AppTheme() {
  const theme = useActiveColorTheme()
  const isSeeThrough = useSurfaceAlpha() < 1
  const colors = useMemo(() => appColorsOf(theme), [theme])
  const isDark = isDarkTheme(theme)

  useLayoutEffect(() => {
    themeStyleElement().textContent = themeRuleOf(colors, isDark)
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
  }, [colors, isDark])

  useEffect(() => {
    rememberStartupColors({ background: colors.terminal, text: colors.text, muted: colors.muted, accent: colors.accent, track: colors.border })
  }, [colors])

  useEffect(() => {
    void window.api.appearance
      .setWindowColors({
        window: colors.terminal,
        titleBar: isSeeThrough ? CLEAR_COLOR : colors.chrome,
        symbols: colors.text
      })
      .catch(() => undefined)
  }, [colors, isSeeThrough])

  return null
}
