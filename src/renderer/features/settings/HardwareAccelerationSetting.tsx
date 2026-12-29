import { useLoaded } from '../../ui/helpers/useLoaded'
import { ToggleRow } from '../../ui/molecules/ToggleRow'
import { RotateCw } from 'lucide-react'
import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { rememberAgentsBeforeClose } from '../../state/agentsBeforeClose'
import { askToConfirm } from '../../state/confirmStore'
import { saveSessionNow } from '../../state/sessionPersistence'
import { toast } from '../../state/toastStore'
import { Button } from '../../ui/atoms/Button'
import { SettingsSection } from '../../ui/molecules/SettingsSection'

async function restartAfterConfirm(): Promise<void> {
  const isConfirmed = await askToConfirm({
    title: 'Restart O-BROS?',
    message: 'Open terminals and the programs running in them are closed. Your tabs come back after the restart.',
    confirmLabel: 'Restart'
  })
  if (isConfirmed) {
    await rememberAgentsBeforeClose()
    saveSessionNow()
    await window.api.app.restart()
  }
}

export function HardwareAccelerationSetting() {
  const [state, setState] = useLoaded(() => window.api.app.hardwareAcceleration(), null)

  async function change(isEnabled: boolean): Promise<void> {
    try {
      await window.api.app.setHardwareAcceleration(isEnabled)
      setState(await window.api.app.hardwareAcceleration())
    } catch (error) {
      toast.error(friendlyErrorMessage(error, 'Could not save the setting.'))
    }
  }

  if (state === null) {
    return null
  }
  const needsRestart = state.isSaved !== state.isActive

  return (
    <SettingsSection
      title="Graphics card"
      description="Keeps scrolling and animations smooth. Turning it off saves about 35 MB of memory but can feel slower. Needs a restart."
      actions={
        needsRestart && (
          <Button variant="primary" onClick={() => void restartAfterConfirm()}>
            <RotateCw size={14} /> Restart now
          </Button>
        )
      }
    >
      <ToggleRow isOn={state.isSaved} onChange={(isOn) => void change(isOn)}>Use the graphics card (hardware acceleration)</ToggleRow>
      {needsRestart && (
        <p className="muted">
          {state.isSaved ? 'The graphics card will be used again' : 'The graphics card will be turned off'} after O-BROS
          restarts.
        </p>
      )}
    </SettingsSection>
  )
}
