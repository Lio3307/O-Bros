import { useTerminalSettingsStore } from '../../../state/terminalSettingsStore'
import { SegmentedControl } from '../../../ui/molecules/SegmentedControl'
import { SettingsSection } from '../../../ui/molecules/SettingsSection'
import { AGENT_POLICY_NOTES, AGENT_POLICY_OPTIONS } from './agentPolicyOptions'

export function AgentHostSetting() {
  const agentHostPolicy = useTerminalSettingsStore((state) => state.agentHostPolicy)
  const setAgentHostPolicy = useTerminalSettingsStore((state) => state.setAgentHostPolicy)

  return (
    <SettingsSection
      title="GitHub and GitLab"
      description="When an agent uses gh or glab to change something or show your sign-in token. Reading is always allowed."
      details="Changes include create, merge, close, comment, review, release, delete, settings, secrets, workflow runs, and API calls that send data. Your own gh and glab commands are never stopped."
    >
      <SegmentedControl
        className="settings-segmented"
        options={AGENT_POLICY_OPTIONS}
        value={agentHostPolicy}
        onChange={setAgentHostPolicy}
      />
      <p className="muted">{AGENT_POLICY_NOTES[agentHostPolicy]}</p>
    </SettingsSection>
  )
}
