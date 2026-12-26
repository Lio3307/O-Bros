import { RowText } from '../../ui/molecules/RowText'
import { useEffect, useState } from 'react'
import { lastPathSegment } from '../../../shared/paths'
import { Button } from '../../ui/atoms/Button'
import { SettingsSection } from '../../ui/molecules/SettingsSection'

export function TrustedFoldersSetting() {
  const [folders, setFolders] = useState<string[]>([])

  useEffect(() => {
    void window.api.trust.list().then(setFolders)
  }, [])

  async function stopTrusting(folder: string): Promise<void> {
    await window.api.trust.revoke(folder)
    setFolders(await window.api.trust.list())
  }

  return (
    <SettingsSection
      title="Trusted folders"
      description="Folders you allowed to run programs from their own settings. If you stop trusting one, its Git panel and its own language server turn off."
    >
      <div className="table">
        {folders.length === 0 && <p className="panel-empty">No trusted folders yet.</p>}
        {folders.map((folder) => (
          <div key={folder} className="table-row">
            <RowText title={lastPathSegment(folder)}>
              <span className="muted">{folder}</span>
            </RowText>
            <Button variant="remove" onClick={() => stopTrusting(folder)}>
              Stop trusting
            </Button>
          </div>
        ))}
      </div>
    </SettingsSection>
  )
}
