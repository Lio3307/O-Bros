import { SettingsPageLayout } from '../../../ui/SettingsPageLayout'
import { AgentCommitSetting } from './AgentCommitSetting'
import { AgentGitSetting } from './AgentGitSetting'
import { AgentHostSetting } from './AgentHostSetting'
import '../settings.css'
import '../settingsControls.css'

export function AgentPermissionsPage() {
  return (
    <SettingsPageLayout title="Agent permissions" description="What agents may do with git, GitHub and GitLab. These choices apply to agents, not to commands you run yourself.">
      <AgentGitSetting />
      <AgentHostSetting />
      <AgentCommitSetting />
    </SettingsPageLayout>
  )
}
