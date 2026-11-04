import { SCROLLBACK_CHOICES, useTerminalSettingsStore, type AfterRestart } from '../../state/terminalSettingsStore'
import './settings.css'
import './settingsControls.css'
import { SettingsPageLayout } from '../../ui/SettingsPageLayout'
import { SettingsSection } from '../../ui/SettingsSection'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { AgentCommitSetting } from './AgentCommitSetting'
import { AGENT_POLICY_NOTES, AGENT_POLICY_OPTIONS } from './agentPolicyOptions'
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
  const agentGitPolicy = useTerminalSettingsStore((state) => state.agentGitPolicy)
  const useGpuRendering = useTerminalSettingsStore((state) => state.useGpuRendering)
  const setUseGpuRendering = useTerminalSettingsStore((state) => state.setUseGpuRendering)
  const setAgentGitPolicy = useTerminalSettingsStore((state) => state.setAgentGitPolicy)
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
        description={
          <>
            Lines you can scroll back to. Every terminal keeps its own history in memory, so a smaller number uses less
            memory when you have many terminals open.
          </>
        }
      >
        <SegmentedControl
          className="settings-segmented"
          options={SCROLLBACK_CHOICES.map((lines) => ({ value: lines, label: `${lines.toLocaleString()} lines` }))}
          value={scrollback}
          onChange={setScrollback}
        />
      </SettingsSection>

      <SettingsSection
        title="Drawing"
        description={
          <>
            With the graphics card, lines, boxes and block characters (such as an agent's logo) join up cleanly and heavy
            output scrolls faster. Only the terminals on screen use it, about 40 MB for one. Without it, terminals use less
            memory, but those characters come from the font and can show small gaps.
          </>
        }
      >
        <label className="toggle-row">
          <input type="checkbox" role="switch" checked={useGpuRendering} onChange={(event) => setUseGpuRendering(event.target.checked)} />
          <span>Draw terminals with the graphics card (smoother, uses more memory)</span>
        </label>
      </SettingsSection>

      <SettingsSection
        title="Agents after a restart"
        description={
          <>
            What a terminal that ran an agent does when O-BROS opens again, after you closed it or installed an update. Agents
            whose conversations O-BROS can read come back to the exact conversation that terminal had. Agents that can only
            continue their latest conversation continue that one, and other agents can be started again. Which agent can do
            what is listed in resources/agents/agent-sessions.json.
          </>
        }
      >
        <SegmentedControl className="settings-segmented" options={AFTER_RESTART_OPTIONS} value={afterRestart} onChange={setAfterRestart} />
        <p className="muted">{AFTER_RESTART_NOTES[afterRestart]}</p>
      </SettingsSection>

      <SettingsSection
        title="Agents and git"
        description={
          <>
            What happens when an agent in an O-BROS terminal tries to commit (also through merge, cherry-pick, revert or
            rebase), push, or create, delete or rename a branch or worktree. Agents are recognised by the program that runs
            git, so this also covers agents you start by typing their name. Your own git commands are never stopped.
          </>
        }
      >
        <SegmentedControl
          className="settings-segmented"
          options={AGENT_POLICY_OPTIONS}
          value={agentGitPolicy}
          onChange={setAgentGitPolicy}
        />
        <p className="muted">{AGENT_POLICY_NOTES[agentGitPolicy]}</p>
        <p className="muted">For gh and glab, see Settings → Integrations.</p>
      </SettingsSection>

      <AgentCommitSetting />

      <section className="settings-section">
        <h2 className="settings-subtitle">Notifications</h2>
        <label className="toggle-row">
          <input
            type="checkbox" role="switch"
            checked={notifyWhenFinished}
            onChange={(event) => setNotifyWhenFinished(event.target.checked)}
          />
          <span>Notify me when an agent or command finishes or asks me a question while I am elsewhere</span>
        </label>
        <p className="muted">
          An agent notifies once per message you send. A command you ran notifies when it has really ended after 8 seconds or more, so a dev server that keeps running stays silent. Typing without pressing Enter never notifies. A question such as "Do you want to proceed?" or a yes/no prompt notifies right away.
        </p>
      </section>
    </SettingsPageLayout>
  )
}
