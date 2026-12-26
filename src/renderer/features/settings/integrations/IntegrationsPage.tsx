import { useCallback, useState } from 'react'
import { friendlyErrorMessage } from '../../../../shared/friendlyError'
import { INTEGRATIONS, type IntegrationsReport } from '../../../../shared/integrations'
import { toast } from '../../../state/toastStore'
import { SettingsPageLayout } from '../../../ui/molecules/SettingsPageLayout'
import { SettingsSection } from '../../../ui/molecules/SettingsSection'
import { useLiveRefresh } from '../../../ui/helpers/useLiveRefresh'
import { IntegrationCard } from './IntegrationCard'
import './integrations.css'

export function IntegrationsPage() {
  const [report, setReport] = useState<IntegrationsReport | null>(null)
  const [isChecking, setIsChecking] = useState(false)

  const recheck = useCallback(async () => {
    setIsChecking(true)
    try {
      setReport(await window.api.integrations.read())
    } catch (error) {
      toast.error(friendlyErrorMessage(error, 'Could not check the integrations. Please try again.'))
    } finally {
      setIsChecking(false)
    }
  }, [])

  useLiveRefresh(recheck, null, { refreshNow: true })

  return (
    <SettingsPageLayout
      title="Integrations"
      description="Connect GitHub and GitLab for pull requests, issues and checks."
    >
      <SettingsSection
        title="Code hosts"
        description="Uses each host's official command-line tool and its own sign-in. O-BROS never sees your token."
      >
        <div className="integration-list">
          {INTEGRATIONS.map((info) => (
            <IntegrationCard
              key={info.id}
              info={info}
              status={report?.statuses.find((status) => status.id === info.id) ?? null}
              canInstallWithWinget={report?.canInstallWithWinget ?? false}
              isChecking={isChecking}
              onRecheck={() => void recheck()}
            />
          ))}
        </div>
      </SettingsSection>
    </SettingsPageLayout>
  )
}
