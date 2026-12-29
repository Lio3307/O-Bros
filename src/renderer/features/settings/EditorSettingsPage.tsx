import { Switch } from '../../ui/atoms/Switch'
import { RowText } from '../../ui/molecules/RowText'
import { ToggleRow } from '../../ui/molecules/ToggleRow'
import { isLanguageEnabled, useEditorSettingsStore } from '../../state/editorSettingsStore'
import { LINT_MODES, type LintMode } from '../editor/editorSettings'
import { LANGUAGES, OTHER_LANGUAGE_NAMES, type LanguageId } from '../editor/languageRegistry'
import { AutoSaveSetting } from './AutoSaveSetting'
import { ColorThemeSetting } from './ColorThemeSetting'
import { TextCursorSetting } from './TextCursorSetting'
import './settings.css'
import './settingsControls.css'
import { SettingsPageLayout } from '../../ui/molecules/SettingsPageLayout'
import { SettingsSection } from '../../ui/molecules/SettingsSection'
import { SegmentedControl } from '../../ui/molecules/SegmentedControl'

const OTHER_LANGUAGE_EXAMPLES = ['Vue', 'Shell', 'TOML', 'Dockerfile', 'Kotlin', 'Swift', 'Ruby', 'C#'].filter((name) =>
  OTHER_LANGUAGE_NAMES.includes(name)
)
const OTHER_LANGUAGES_DETAIL = `${OTHER_LANGUAGE_EXAMPLES.join(', ')} and ${OTHER_LANGUAGE_NAMES.length - OTHER_LANGUAGE_EXAMPLES.length} more`

interface LanguageRowProps {
  id: LanguageId
  label: string
  detail: string
  tools: string
}

function LanguageRow({ id, label, detail, tools }: LanguageRowProps) {
  const isEnabled = useEditorSettingsStore((state) => isLanguageEnabled(state, id))
  const setLanguageEnabled = useEditorSettingsStore((state) => state.setLanguageEnabled)
  return (
    <label className="table-row toggle-row">
      <Switch isOn={isEnabled} onChange={(isOn) => setLanguageEnabled(id, isOn)} />
      <RowText title={label}>
        <span className="muted">{detail}</span>
      </RowText>
      <span className="muted">{tools}</span>
    </label>
  )
}

const LINT_MODE_LABELS: Record<LintMode, string> = {
  off: 'Off',
  'on-save': 'On save',
  'as-you-type': 'As you type'
}

export function EditorSettingsPage() {
  const settings = useEditorSettingsStore()

  return (
    <SettingsPageLayout
      title="Editor"
      description="Some changes apply only to files you open afterwards."
    >
      <ColorThemeSetting />

      <TextCursorSetting />

      <AutoSaveSetting />

      <SettingsSection
        title="Vim mode"
        description="Edit with Vim keys. :w saves and :q closes the tab."
        details="Includes normal, insert and visual modes, motions, text objects, counts, registers, marks, macros and search. :wq and :x save and close, and :q! closes without saving. The current mode shows at the bottom of the editor."
      >
        <ToggleRow isOn={settings.vimMode} onChange={settings.setVimMode}>Use Vim keys in the editor</ToggleRow>
      </SettingsSection>

      <SettingsSection
        title="Linter"
        description="Checks JavaScript and TypeScript with the ESLint or oxlint your project uses."
        details="It runs only when the package.json of your project lists the tool, the tool is installed there and you trust the folder. Other projects are left alone."
      >
        <SegmentedControl
          className="settings-segmented"
          options={LINT_MODES.map((mode) => ({ value: mode, label: LINT_MODE_LABELS[mode] }))}
          value={settings.lintMode}
          onChange={settings.setLintMode}
        />
      </SettingsSection>

      <SettingsSection
        title="Formatter"
        description="Formats with the Prettier or oxfmt your project uses. Press Shift+Alt+F."
        details="Available for JavaScript, TypeScript, JSON, CSS, HTML, Markdown and YAML, when the package.json of your project lists the tool, the tool is installed there and you trust the folder."
      >
        <ToggleRow isOn={settings.formatOnSave} onChange={settings.setFormatOnSave}>Format when saving (Ctrl+S)</ToggleRow>
      </SettingsSection>

      <SettingsSection
        title="Languages"
        description="Turn a language off to open its files as plain text, which uses less memory."
        details="O-BROS recognizes a file by its name, or by its first line when the name says nothing. Colors load only when you open a matching file."
      >
        <div className="table">
          {LANGUAGES.map((language) => (
            <LanguageRow
              key={language.id}
              id={language.id}
              label={language.label}
              detail={language.extensions.map((extension) => `.${extension}`).join('  ')}
              tools={[language.canLint ? 'Lint' : null, language.canFormat ? 'Format' : null].filter(Boolean).join(' · ')}
            />
          ))}
          <LanguageRow id="other" label="Every other language" detail={OTHER_LANGUAGES_DETAIL} tools="" />
        </div>
      </SettingsSection>
    </SettingsPageLayout>
  )
}
