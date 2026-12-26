import { SettingsPageLayout } from '../../../ui/molecules/SettingsPageLayout'
import { AgentCommitSetting } from './AgentCommitSetting'
import { AgentGitSetting } from './AgentGitSetting'
import { AgentHostSetting } from './AgentHostSetting'
import '../settings.css'
import '../settingsControls.css'

export function AgentPermissionsPage() {
  return (
    <SettingsPageLayout title="Agent permissions" description="What agents may do with git, GitHub and GitLab, not what you do yourself. This is a guard, not a lock: an agent can get around it, for example by starting the real git, gh or glab directly, and on Windows some versions of Git Bash do that for git.">
      <AgentGitSetting />
      <AgentHostSetting />
      <AgentCommitSetting />
    </SettingsPageLayout>
  )
}
