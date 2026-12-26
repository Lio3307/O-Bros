import { Plus } from 'lucide-react'
import { useState } from 'react'
import { accountFolderSuffix } from '../../../shared/accountFolderName'
import { friendlyErrorMessage } from '../../../shared/friendlyError'
import { formatAge } from '../../../shared/time'
import type { DetectedAccount, ProviderId } from '../../../shared/types'
import { selectActiveAccount, useAccountsStore } from '../../state/accountsStore'
import { useIsProviderPresent } from '../../state/presentProviders'
import { openAccountSignInTerminal } from '../../state/openTerminal'
import { useRefreshStore } from '../../state/refreshStore'
import { toast } from '../../state/toastStore'
import { useUsageStore } from '../../state/usageStore'
import { AccountsRefreshButton } from '../../ui/organisms/AccountsRefreshButton'
import { ProviderMark } from '../../ui/organisms/ProviderMark'
import { UsageCell } from '../../ui/organisms/UsageCell'
import { useNow } from '../../ui/helpers/useNow'
import './settings.css'
import './settingsControls.css'
import { Button } from '../../ui/atoms/Button'
import { SettingsPageLayout } from '../../ui/molecules/SettingsPageLayout'
import { OtherAgentLogins } from './OtherAgentLogins'
import { CustomProviders } from './providers/CustomProviders'
import { PlanProviderBlocks } from './providers/PlanProviderBlocks'

const USAGE_TEXT_REFRESH_MS = 30_000
const SYSTEM_DEFAULT_TITLE = 'System default'

interface ProviderSection {
  provider: ProviderId
  title: string
  description: string
  signInCommand: string
}

const providerSections: ProviderSection[] = [
  {
    provider: 'claude',
    title: 'Claude',
    description: 'Your normal Claude login works as it is. Add an account only to switch between several.',
    signInCommand: 'claude auth login'
  },
  {
    provider: 'codex',
    title: 'Codex',
    description: 'Your normal Codex login works as it is. Add an account only to switch between several.',
    signInCommand: 'codex login'
  }
]

function accountSubtitle(account: DetectedAccount): string {
  if (!account.isSystemDefault) {
    return account.configDir
  }
  return account.label === SYSTEM_DEFAULT_TITLE ? 'Your current login on this computer.' : account.label
}

function AccountCard({ account, isActive, now }: { account: DetectedAccount; isActive: boolean; now: number }) {
  const usage = useUsageStore((state) => state.usageByAccountId[account.id])
  const selectAccount = useAccountsStore((state) => state.selectAccount)

  function useThisAccount(): void {
    selectAccount(account)
    toast.success(`New terminals now use ${account.label}. Open terminals keep their account.`)
  }

  return (
    <div className="account-card">
      <div className="account-card-main">
        <div className="account-card-title">
          <span className="account-label">{account.isSystemDefault ? SYSTEM_DEFAULT_TITLE : account.label}</span>
          {isActive && <span className="chip chip-current">Active</span>}
        </div>
        <span className="muted account-card-subtitle">{accountSubtitle(account)}</span>
      </div>
      <UsageCell label="5 hours" window={usage?.fiveHour ?? null} now={now} />
      <UsageCell label="Weekly" window={usage?.weekly ?? null} now={now} />
      {!isActive && (
        <Button variant="outline" onClick={useThisAccount}>
          Use
        </Button>
      )}
    </div>
  )
}

function ProviderBlock({ section }: { section: ProviderSection }) {
  const allAccounts = useAccountsStore((state) => state.accounts)
  const activeAccount = useAccountsStore((state) => selectActiveAccount(state, section.provider))
  const now = useNow(USAGE_TEXT_REFRESH_MS)
  const [isNaming, setIsNaming] = useState(false)
  const [accountName, setAccountName] = useState('')
  const accounts = allAccounts.filter((account) => account.provider === section.provider)
  const canCreate = accountFolderSuffix(accountName) !== ''

  function cancelNaming(): void {
    setIsNaming(false)
    setAccountName('')
  }

  async function addAccount(): Promise<void> {
    if (!canCreate) {
      return
    }
    try {
      await openAccountSignInTerminal(section.provider, accountName, section.signInCommand)
      toast.success('A terminal opened for ' + accountName.trim() + '. Finish signing in there, then press Rescan.')
      cancelNaming()
    } catch (error) {
      toast.error(friendlyErrorMessage(error, 'Could not add the account. Please try again.'))
    }
  }

  return (
    <section className="provider-block">
      <header className="provider-header">
        <span className="provider-title">
          <ProviderMark provider={section.provider} /> {section.title}
        </span>
        <p className="muted">{section.description}</p>
      </header>

      <div className="accounts-heading">
        <h2 className="settings-subtitle">Accounts</h2>
        <Button variant="outline" onClick={() => setIsNaming(true)}>
          <Plus size={14} /> Add account
        </Button>
      </div>
      {isNaming && (
        <div className="add-account-form">
          <p className="add-account-steps">
            1. Give the account a short name, for example <span className="mono">work</span> or{' '}
            <span className="mono">personal</span>.
            <br />
            2. A terminal opens and {section.title} shows a sign-in link. Open it in your browser and approve.
            <br />
            3. Come back here and press Rescan. The account appears in the list.
          </p>
          <div className="add-account-row">
            <input
              className="field"
              placeholder="Account name"
              autoFocus
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  void addAccount()
                } else if (event.key === 'Escape') {
                  cancelNaming()
                }
              }}
            />
            <Button variant="primary" disabled={!canCreate} onClick={() => addAccount()}>
              Create and sign in
            </Button>
            <Button variant="outline" onClick={cancelNaming}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="account-list">
        {accounts.length === 0 && (
          <p className="account-note">No {section.title} login found on this computer yet. Add an account to sign in.</p>
        )}
        {accounts.map((account) => (
          <AccountCard key={account.id} account={account} isActive={account.id === activeAccount?.id} now={now} />
        ))}
      </div>
    </section>
  )
}

function useVisibleProviderSections(): ProviderSection[] {
  const isProviderPresent = useIsProviderPresent()
  return providerSections.filter((section) => isProviderPresent(section.provider))
}

function LastUpdatedText() {
  const lastRefreshedAt = useRefreshStore((state) => state.lastRefreshedAt)
  const now = useNow(USAGE_TEXT_REFRESH_MS)

  if (lastRefreshedAt === null) {
    return null
  }
  return <span className="muted">Updated {formatAge(lastRefreshedAt, now)}</span>
}

export function ProviderAccountsPage() {
  const sections = useVisibleProviderSections()

  return (
    <SettingsPageLayout
      title="Provider accounts"
      description="The logins your agents use. O-BROS does not change your agents' logins or show their keys and tokens."
      details="Use changes the account of new terminals and team members. Open terminals keep the account they started with, also after a restart. Conversations stay with the account that made them: History lists all of them, and Resume uses that account. To carry one over to the new account, choose Continue in another agent and pick the same agent; it gets a recap."
      actions={
        <>
          <LastUpdatedText />
          <AccountsRefreshButton variant="labeled" label="Rescan" />
        </>
      }
    >
      {sections.map((section) => (
        <ProviderBlock key={section.provider} section={section} />
      ))}
      <PlanProviderBlocks />
      <OtherAgentLogins />
      <CustomProviders />
    </SettingsPageLayout>
  )
}
