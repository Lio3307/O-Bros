import type { ReactNode } from 'react'
import { MoreDetails } from './MoreDetails'

interface SettingsPageLayoutProps {
  title: string
  description: ReactNode
  details?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}

export function SettingsPageLayout({ title, description, details, actions, children }: SettingsPageLayoutProps) {
  return (
    <div className="settings-page">
      <header className="settings-header">
        <div className="settings-text">
          <h1 className="settings-title">{title}</h1>
          <p className="muted">{description}</p>
          {details !== undefined && <MoreDetails>{details}</MoreDetails>}
        </div>
        {actions !== undefined && <div className="settings-header-actions">{actions}</div>}
      </header>
      {children}
    </div>
  )
}
