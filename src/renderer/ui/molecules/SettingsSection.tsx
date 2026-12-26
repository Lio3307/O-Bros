import type { ReactNode } from 'react'
import { MoreDetails } from './MoreDetails'

interface SettingsSectionProps {
  title: string
  description?: ReactNode
  details?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}

export function SettingsSection({ title, description, details, actions, children }: SettingsSectionProps) {
  const heading = (
    <div className="settings-text">
      <h2 className="settings-subtitle">{title}</h2>
      {description !== undefined && <p className="muted">{description}</p>}
      {details !== undefined && <MoreDetails>{details}</MoreDetails>}
    </div>
  )

  return (
    <section className="settings-section">
      {actions === undefined ? (
        heading
      ) : (
        <div className="accounts-heading">
          {heading}
          <div className="settings-section-actions">{actions}</div>
        </div>
      )}
      {children}
    </section>
  )
}
