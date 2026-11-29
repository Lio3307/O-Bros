import { IDLE_STOP_CHOICES_MINUTES } from '../../../shared/teamPolicy'
import { useTeamPolicyStore } from '../../state/teamPolicyStore'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { SettingsSection } from '../../ui/SettingsSection'

const NEVER = 0

const STOP_OPTIONS = [
  ...IDLE_STOP_CHOICES_MINUTES.map((minutes) => ({ value: minutes, label: `After ${minutes} min` })),
  { value: NEVER, label: 'Never' }
]

export function TeamMemorySetting() {
  const policy = useTeamPolicyStore((state) => state.policy)
  const setPolicy = useTeamPolicyStore((state) => state.setPolicy)

  return (
    <SettingsSection
      title="Free memory automatically"
      description="Finished members keep using memory until they stop. A member waiting for your answer is never stopped for being idle."
      details="Stopping a member keeps its conversation unless you turn on the last option. You can also stop members yourself in the Team view or in Storage and memory."
    >
      <p className="muted">Stop a member that finished and stayed idle:</p>
      <SegmentedControl
        className="settings-segmented"
        options={STOP_OPTIONS}
        value={policy.stopIdleAfterMinutes ?? NEVER}
        onChange={(minutes) => setPolicy({ stopIdleAfterMinutes: minutes === NEVER ? null : minutes })}
      />
      <label className="toggle-row">
        <input
          type="checkbox" role="switch"
          checked={policy.stopWhenSummonerCloses}
          onChange={(event) => setPolicy({ stopWhenSummonerCloses: event.target.checked })}
        />
        <span>Stop members when the agent that summoned them closes</span>
      </label>
      <label className="toggle-row">
        <input
          type="checkbox" role="switch"
          checked={policy.deleteChatWhenStopped}
          onChange={(event) => setPolicy({ deleteChatWhenStopped: event.target.checked })}
        />
        <span>
          Move a member's conversation to the Recycle Bin or Trash when it stops (Claude and Codex only). You can no longer
          resume it. Your files are not touched.
        </span>
      </label>
    </SettingsSection>
  )
}
