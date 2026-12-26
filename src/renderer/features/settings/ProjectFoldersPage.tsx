import { RowText } from '../../ui/molecules/RowText'
import { FolderPlus } from 'lucide-react'
import { useProjectsStore } from '../../state/projectsStore'
import './settings.css'
import { Button } from '../../ui/atoms/Button'
import { SettingsPageLayout } from '../../ui/molecules/SettingsPageLayout'
import { RepositorySearchSetting } from './RepositorySearchSetting'
import { TrustedFoldersSetting } from './TrustedFoldersSetting'

export function ProjectFoldersPage() {
  const roots = useProjectsStore((state) => state.roots)
  const addRoot = useProjectsStore((state) => state.addRoot)
  const removeRoot = useProjectsStore((state) => state.removeRoot)

  return (
    <SettingsPageLayout
      title="Project folders"
      description="O-BROS only reads and edits files inside these folders."
      actions={
        <>
          <Button variant="outline" onClick={() => addRoot()}>
            <FolderPlus size={14} /> Add folder
          </Button>
        </>
      }
    >
      <div className="table">
        {roots.length === 0 && <p className="panel-empty">No folders added yet.</p>}
        {roots.map((root) => (
          <div key={root.path} className="table-row">
            <RowText title={root.name}>
              <span className="muted">{root.path}</span>
            </RowText>
            <Button
              variant="remove"
              title="Remove from this list. Your files are not deleted."
              onClick={() => removeRoot(root.path)}
            >
              Remove
            </Button>
          </div>
        ))}
      </div>

      <RepositorySearchSetting />
      <TrustedFoldersSetting />
    </SettingsPageLayout>
  )
}
