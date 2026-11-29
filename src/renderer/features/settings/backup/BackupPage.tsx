import { Download, Upload } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../ui/Button'
import { SettingsPageLayout } from '../../../ui/SettingsPageLayout'
import { SettingsSection } from '../../../ui/SettingsSection'
import { exportSettings, importSettings } from './settingsBackupActions'
import '../settings.css'

export function BackupPage() {
  const [includeProjectFolders, setIncludeProjectFolders] = useState(true)

  return (
    <SettingsPageLayout
      title="Backup and restore"
      description="Save your O-BROS settings to a JSON file, and load them again on this or another computer."
    >
      <SettingsSection
        title="Export"
        description="Saves your settings, including your commit name and email. Logins, keys and tokens are never included."
        details="Includes themes, editor and terminal settings, shortcuts, agent buttons and permissions. Open tabs and recent files are left out."
        actions={
          <Button variant="outline" onClick={() => exportSettings(includeProjectFolders)}>
            <Download size={14} /> Export settings…
          </Button>
        }
      >
        <label className="toggle-row">
          <input
            type="checkbox" role="switch"
            checked={includeProjectFolders}
            onChange={(event) => setIncludeProjectFolders(event.target.checked)}
          />
          <span>Include the list of project folders</span>
        </label>
      </SettingsSection>

      <SettingsSection
        title="Import"
        description="Replaces your settings with the ones in a file. You see what it contains before anything changes."
        details="Project folders are added only if they exist on this computer."
        actions={
          <Button variant="outline" onClick={() => importSettings()}>
            <Upload size={14} /> Import settings…
          </Button>
        }
      />
    </SettingsPageLayout>
  )
}
