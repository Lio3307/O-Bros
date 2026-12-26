import { useEffect, useState } from 'react'
import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { REPOSITORY_SEARCH_DEPTHS } from '../../../shared/repositorySearch'
import { toast } from '../../state/toastStore'
import { SegmentedControl } from '../../ui/molecules/SegmentedControl'
import { SettingsSection } from '../../ui/molecules/SettingsSection'
import { pluralize } from '../../../shared/pluralize'

export function RepositorySearchSetting() {
  const [depth, setDepth] = useState<number | null>(null)

  useEffect(() => {
    window.api.projects
      .searchDepth()
      .then(setDepth)
      .catch(() => setDepth(null))
  }, [])

  async function change(nextDepth: number): Promise<void> {
    try {
      await window.api.projects.setSearchDepth(nextDepth)
      setDepth(nextDepth)
    } catch (error) {
      toast.error(friendlyErrorMessage(error, 'Could not save the setting.'))
    }
  }

  if (depth === null) {
    return null
  }

  return (
    <SettingsSection
      title="How deep to look for repositories"
      description="How many folder levels the Git page searches. Deeper searches take longer."
      details="3 levels finds C:\xampp\htdocs\app, and 5 also finds C:\Users\you\source\repos\app. Each search stops after 20 seconds or 100 repositories."
    >
      <SegmentedControl
        className="settings-segmented"
        options={REPOSITORY_SEARCH_DEPTHS.map((value) => ({ value, label: pluralize(value, 'level', 'levels') }))}
        value={depth}
        onChange={(value) => void change(value)}
      />
    </SettingsSection>
  )
}
