import type { CSSProperties } from 'react'
import { ToggleRow } from '../../ui/molecules/ToggleRow'
import { normalizeHexColor } from '../../../shared/hexColor'
import { useActiveColorTheme } from '../../state/colorThemeStore'
import { useEditorSettingsStore } from '../../state/editorSettingsStore'
import { Button } from '../../ui/atoms/Button'
import { cn } from '../../ui/helpers/cn'
import { SegmentedControl } from '../../ui/molecules/SegmentedControl'
import { SettingsSection } from '../../ui/molecules/SettingsSection'
import { CURSOR_SHAPES, type CursorShape } from '../editor/editorSettings'

const FALLBACK_PICKER_COLOR = '#ffffff'
const SHAPE_LABELS: Record<CursorShape, string> = { line: 'Line', block: 'Block', underline: 'Underline' }

function CursorPreview({ shape, color, blinks }: { shape: CursorShape; color: string; blinks: boolean }) {
  const theme = useActiveColorTheme()
  return (
    <div className="cursor-preview" style={{ backgroundColor: theme.background, color: theme.foreground }} aria-hidden="true">
      <span>const total = 4</span>
      <span className={cn('cursor-preview-caret', `cursor-preview-${shape}`, blinks && 'cursor-preview-blinking')} style={{ '--caret-color': color } as CSSProperties}>
        2
      </span>
    </div>
  )
}

export function TextCursorSetting() {
  const settings = useEditorSettingsStore()
  const themeCursor = useActiveColorTheme().cursor
  const shownColor = settings.cursorColor ?? themeCursor

  return (
    <SettingsSection
      title="Text cursor"
      description="How the cursor looks in the editor. The terminal has its own cursor."
    >
      <CursorPreview shape={settings.cursorShape} color={shownColor} blinks={settings.cursorBlinks} />
      <div className="settings-row">
        <span className="settings-row-label">Shape</span>
        <SegmentedControl
          options={CURSOR_SHAPES.map((shape) => ({ value: shape, label: SHAPE_LABELS[shape] }))}
          value={settings.cursorShape}
          onChange={settings.setCursorShape}
        />
      </div>
      <div className="settings-row">
        <span className="settings-row-label">Color</span>
        <label className="cursor-color-pick" title="Choose a color">
          <input type="color" value={normalizeHexColor(shownColor) ?? FALLBACK_PICKER_COLOR} onChange={(event) => settings.setCursorColor(event.target.value)} />
          <span className="mono">{settings.cursorColor === null ? 'Theme color' : settings.cursorColor}</span>
        </label>
        {settings.cursorColor !== null && (
          <Button variant="outline" onClick={() => settings.setCursorColor(null)}>
            Use the theme color
          </Button>
        )}
      </div>
      <ToggleRow isOn={settings.cursorBlinks} onChange={settings.setCursorBlinks}>Blink</ToggleRow>
      <ToggleRow isOn={settings.cursorGlides} onChange={settings.setCursorGlides}>Smooth movement: the cursor glides and leaves a short fading trail when you move, while typing stays instant</ToggleRow>
    </SettingsSection>
  )
}
