import { RowText } from '../../ui/molecules/RowText'
import { useEffect, useState } from 'react'
import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { shortAgentName } from '../../../shared/agentLaunchers'
import type { WotSkillTarget } from '../../../shared/types'
import { useTeamStore } from '../../state/teamStore'
import { toast } from '../../state/toastStore'
import { AgentIcon } from '../../ui/organisms/AgentIcon'
import { Chip } from '../../ui/molecules/Chip'
import { Button } from '../../ui/atoms/Button'
import { LoadingText } from '../../ui/molecules/LoadingText'
import { SettingsPageLayout } from '../../ui/molecules/SettingsPageLayout'
import { SettingsSection } from '../../ui/molecules/SettingsSection'
import { exampleAgentName, useInstalledTeamAgents } from '../team/useInstalledTeamAgents'
import { TeamMemorySetting } from './TeamMemorySetting'
import './settings.css'

function versionText(target: WotSkillTarget): string {
  if (target.status === 'missing') {
    return `Not installed · version ${target.availableVersion} available`
  }
  if (target.status === 'outdated') {
    return `Version ${target.installedVersion} installed · ${target.availableVersion} available`
  }
  return `Version ${target.installedVersion} installed`
}

function readByText(target: WotSkillTarget): string {
  if (target.readBy.length === 0) {
    return 'No agent that reads this folder was found on this computer.'
  }
  return `Used by: ${target.readBy.join(', ')}`
}

function installLabel(target: WotSkillTarget): string {
  if (target.status === 'outdated') {
    return `Update to ${target.availableVersion}`
  }
  return target.status === 'missing' ? 'Install' : 'Reinstall'
}

function SkillRow({ target, onChanged }: { target: WotSkillTarget; onChanged: () => Promise<void> }) {
  async function install(): Promise<void> {
    try {
      await window.api.wot.installSkill(target.id)
      toast.success(`wot ${target.availableVersion} is installed for ${target.title}. Restart the agent if it is running.`)
    } catch (error) {
      toast.error(friendlyErrorMessage(error, 'Could not install the skill.'))
    }
    await onChanged()
  }

  async function remove(): Promise<void> {
    try {
      await window.api.wot.removeSkill(target.id)
      toast.success(`Removed wot from ${target.title}.`)
    } catch (error) {
      toast.error(friendlyErrorMessage(error, 'Could not remove the skill.'))
    }
    await onChanged()
  }

  return (
    <div className="table-row">
      <AgentIcon command={target.iconCommand} size={16} />
      <RowText title={target.title}>
        <span className="muted">{readByText(target)}</span>
        <span className="muted">{versionText(target)}</span>
        <span className="muted">{target.skillPath}</span>
      </RowText>
      {target.status !== 'installed' && (
        <Button variant={target.status === 'outdated' ? 'primary' : 'outline'} onClick={install}>
          {installLabel(target)}
        </Button>
      )}
      {target.status !== 'missing' && (
        <Button variant="remove" onClick={remove}>
          Remove
        </Button>
      )}
    </div>
  )
}

function InstalledAgentsSection() {
  const agents = useInstalledTeamAgents()

  return (
    <SettingsSection
      title="Agents on this computer"
      description="Any of these can join a team, with or without wot installed."
    >
      {agents === null && <p className="muted"><LoadingText text="Looking for agents on this computer…" /></p>}
      {agents !== null && agents.length === 0 && (
        <p className="muted">No agent CLI was found on this computer. Add one in Settings → Agents.</p>
      )}
      {agents !== null && agents.length > 0 && (
        <div className="team-agent-chips">
          {agents.map((agent) => (
            <Chip key={agent.command} title={agent.command} icon={<AgentIcon command={agent.command} size={14} />}>
              {shortAgentName(agent.name)}
            </Chip>
          ))}
        </div>
      )}
    </SettingsSection>
  )
}

function HowToUseSection() {
  const agents = useInstalledTeamAgents()
  const reviewer = exampleAgentName(agents, 1)
  const helper = exampleAgentName(agents, 2)

  return (
    <SettingsSection
      title="How to use it"
      description={`Ask an agent that has wot, in your own words: "ask ${reviewer} to review src/login.ts". Naming the other agent is enough.`}
      details={`Another example: "use ${helper} to write tests for this file while you fix the bug". The agent starts its helpers, waits for their answers and stops them. It never installs an agent you do not have. wot works only in O-BROS terminals, with up to six members at once, and members cannot bring in others. You can watch and stop them in the Team view, and you are notified when one asks a question.`}
    />
  )
}

export function TeamSettingsPage() {
  const [targets, setTargets] = useState<WotSkillTarget[] | null>(null)
  const refreshInstalled = useTeamStore((state) => state.refreshInstalled)

  async function load(): Promise<void> {
    try {
      setTargets(await window.api.wot.skillTargets())
    } catch (error) {
      setTargets([])
      toast.error(friendlyErrorMessage(error, 'Could not find where your agents keep their skills.'))
    }
    await refreshInstalled()
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <SettingsPageLayout
      title="Team (wot)"
      description="wot (work of teams) lets one agent bring in others to help. Nothing changes until you install it."
    >
      <SettingsSection
        title="Install for your agents"
        description="Choose which agents can bring in others. Restart an agent that is already running."
        details="wot is a text file with instructions, called a skill. It contains no passwords or tokens. Claude Code reads its own skills folder, and most other agents read a shared one. Each row shows which of your agents use that folder."
      >
        <div className="table">
          {targets === null && <p className="panel-empty"><LoadingText text="Looking for skill folders…" /></p>}
          {(targets ?? []).map((target) => (
            <SkillRow key={target.id} target={target} onChanged={load} />
          ))}
        </div>
      </SettingsSection>

      <InstalledAgentsSection />

      <HowToUseSection />

      <TeamMemorySetting />
    </SettingsPageLayout>
  )
}
