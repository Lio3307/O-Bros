import { useTerminalSettingsStore } from '../../../state/terminalSettingsStore'
import { SegmentedControl } from '../../../ui/molecules/SegmentedControl'
import { SettingsSection } from '../../../ui/molecules/SettingsSection'
import { AGENT_POLICY_NOTES, AGENT_POLICY_OPTIONS } from './agentPolicyOptions'

export function AgentGitSetting() {
  const agentGitPolicy = useTerminalSettingsStore((state) => state.agentGitPolicy)
  const setAgentGitPolicy = useTerminalSettingsStore((state) => state.setAgentGitPolicy)

  return (
    <SettingsSection
      title="Git"
      description="When an agent tries to commit, push, or change a branch or worktree."
      details="Commits include merge, cherry-pick, revert and rebase. Branch changes mean creating, deleting or renaming one. This also covers agents you start by typing their name. O-BROS still asks you about your own push when it has a warning."
    >
      <SegmentedControl className="settings-segmented" options={AGENT_POLICY_OPTIONS} value={agentGitPolicy} onChange={setAgentGitPolicy} />
      <p className="muted">{AGENT_POLICY_NOTES[agentGitPolicy]}</p>
    </SettingsSection>
  )
}
