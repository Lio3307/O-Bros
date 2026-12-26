import { Check, ImagePlus } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Appearance } from '../../../shared/appearance'
import { useAppearanceStore } from '../../state/appearanceStore'
import { useActiveColorTheme } from '../../state/colorThemeStore'
import { appColorsOf } from '../../theme/themeDerivation'
import { cn } from '../../ui/helpers/cn'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

interface BackgroundTileProps {
  label: string
  hint: string
  isSelected: boolean
  preview: CSSProperties
  placeholder?: ReactNode
  onSelect: () => void
}

function BackgroundTile({ label, hint, isSelected, preview, placeholder, onSelect }: BackgroundTileProps) {
  return (
    <button
      type="button"
      className={cn('background-tile', isSelected && 'background-tile-selected')}
      title={hint}
      aria-pressed={isSelected}
      onClick={onSelect}
    >
      <span className="background-tile-preview" style={preview} aria-hidden="true">
        {placeholder}
        <span className="background-tile-panel" />
        {isSelected && (
          <span className="background-tile-check">
            <Check size={12} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="background-tile-label">{label}</span>
    </button>
  )
}

function imagePreview(url: string | null | undefined, color: string, panel: string): CSSProperties {
  const base = { backgroundColor: color, '--tile-panel': panel } as CSSProperties
  return url === null || url === undefined ? base : { ...base, backgroundImage: `url("${url}")` }
}

function withCrossfade(change: () => void): void {
  if (!('startViewTransition' in document) || window.matchMedia(REDUCED_MOTION_QUERY).matches) {
    change()
    return
  }
  document.startViewTransition(() => flushSync(change))
}

export function BackgroundPicker() {
  const appearance = useAppearanceStore((state) => state.appearance)
  const update = useAppearanceStore((state) => state.update)
  const wallpaperUrl = useAppearanceStore((state) => state.wallpaperUrl)
  const theme = useActiveColorTheme()
  const isChosen = (background: Appearance['background']) => appearance.background === background
  const basePanel = appColorsOf(theme).panel
  const choose = (changes: Partial<Appearance>) => withCrossfade(() => update(changes))

  return (
    <div className="background-picker">
      <BackgroundTile
        label="Solid"
        hint="The theme color, nothing behind it"
        isSelected={isChosen('solid')}
        preview={imagePreview(null, theme.background, basePanel)}
        onSelect={() => choose({ background: 'solid' })}
      />
      <BackgroundTile
        label="Your image"
        hint="A picture you choose, behind O-BROS"
        isSelected={isChosen('wallpaper')}
        preview={imagePreview(wallpaperUrl, theme.background, basePanel)}
        placeholder={wallpaperUrl === null && <ImagePlus size={18} className="background-tile-icon" />}
        onSelect={() => choose({ background: 'wallpaper' })}
      />
    </div>
  )
}
