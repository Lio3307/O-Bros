import { SCROLLBACK_CHOICES, useTerminalSettingsStore, type AfterRestart } from '../../state/terminalSettingsStore'
import './settings.css'
import './settingsControls.css'
import { SettingsPageLayout } from '../../ui/SettingsPageLayout'
import { SettingsSection } from '../../ui/SettingsSection'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { ColorThemeSetting } from './ColorThemeSetting'

const AFTER_RESTART_OPTIONS: { value: AfterRestart; label: string }[] = [
  { value: 'ask', label: 'Ask' },
  { value: 'resume', label: 'Resume automatically' },
  { value: 'plain', label: 'Plain terminal' }
]

const AFTER_RESTART_NOTES: Record<AfterRestart, string> = {
  ask: 'Each terminal that ran an agent shows a curtain with Resume conversation, Start new and Just the terminal.',
  resume: 'Each terminal that ran an agent continues its conversation by itself. When O-BROS cannot tell which conversation it was, it asks.',
  plain: 'Terminals come back as plain terminals in the same folders. Resume a conversation from History when you want it.'
}

export function TerminalSettingsPage() {
  const scrollback = useTerminalSettingsStore((state) => state.scrollback)
  const setScrollback = useTerminalSettingsStore((state) => state.setScrollback)
  const notifyWhenFinished = useTerminalSettingsStore((state) => state.notifyWhenFinished)
  const setNotifyWhenFinished = useTerminalSettingsStore((state) => state.setNotifyWhenFinished)
  const useGpuRendering = useTerminalSettingsStore((state) => state.useGpuRendering)
  const setUseGpuRendering = useTerminalSettingsStore((state) => state.setUseGpuRendering)
  const afterRestart = useTerminalSettingsStore((state) => state.afterRestart)
  const setAfterRestart = useTerminalSettingsStore((state) => state.setAfterRestart)

  return (
    <SettingsPageLayout
      title="Terminal"
      description="Zoom the terminal text with Ctrl and + or -. Search inside a terminal with Ctrl+F."
    >
      <ColorThemeSetting />

      <SettingsSection
        title="History kept per terminal"
        description="How many lines you can scroll back. Fewer lines use less memory."
      >
        <SegmentedControl
          className="settings-segmented"
          options={SCROLLBACK_CHOICES.map((lines) => ({ value: lines, label: `${lines.toLocaleString()} lines` }))}
          value={scrollback}
          onChange={setScrollback}
        />
      </SettingsSection>

      <SettingsSection
        title="Graphics"
        description="Cleaner lines and faster output. Uses about 40 MB for one terminal on screen."
        details="Only terminals on screen use it. When this is off, lines and block characters come from the font and can show small gaps."
      >
        <label className="toggle-row">
          <input type="checkbox" role="switch" checked={useGpuRendering} onChange={(event) => setUseGpuRendering(event.target.checked)} />
          <span>Draw terminals with the graphics card</span>
        </label>
      </SettingsSection>

      <SettingsSection
        title="Agents after a restart"
        description="What happens to terminals that ran an agent when O-BROS opens again."
        details="When O-BROS can read an agent's conversations and finds the one this terminal had, it returns to that one. Agents it cannot read continue their latest conversation if they support that. Any agent can be started again."
      >
        <SegmentedControl className="settings-segmented" options={AFTER_RESTART_OPTIONS} value={afterRestart} onChange={setAfterRestart} />
        <p className="muted">{AFTER_RESTART_NOTES[afterRestart]}</p>
      </SettingsSection>

      <SettingsSection
        title="Notifications"
        description="Sent only while you are looking at something else."
        details="Agents notify once per message you send, and right away when they ask a question. Plain terminals never notify; a dot on the tab shows that a long command ended."
      >
        <label className="toggle-row">
          <input
            type="checkbox" role="switch"
            checked={notifyWhenFinished}
            onChange={(event) => setNotifyWhenFinished(event.target.checked)}
          />
          <span>Notify me when an agent finishes or asks me a question while I am elsewhere</span>
        </label>
      </SettingsSection>
    </SettingsPageLayout>
  )
}
