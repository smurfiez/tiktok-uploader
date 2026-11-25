import type { ReactNode } from 'react'
import type { AccountSummary } from '@tiktok-uploader/core'
import { lockLabel } from '../utils'

export interface AccountChipProps {
  account?: AccountSummary
  checking?: boolean
  /** When set, the chip becomes a button that re-checks the session. */
  onClick?: () => void
}

export function AccountChip({ account, checking, onClick }: AccountChipProps) {
  let className = ''
  let title: string | undefined
  let label: ReactNode

  if (!account) {
    className = ''
    label = 'No account'
  } else if (checking) {
    className = 'checking'
    label = (
      <>
        <span className="status-dot checking" />
        Checking…
      </>
    )
  } else if (account.locked) {
    className = 'locked'
    title = account.lockSource ? `Locked by ${account.lockSource}` : 'Locked by another process'
    label = (
      <>
        <span className="status-dot locked" />
        {lockLabel(account.lockSource)}
      </>
    )
  } else if (account.signedIn) {
    className = 'ok'
    label = (
      <>
        <span className="status-dot ok" />
        Signed in
      </>
    )
  } else {
    className = 'bad'
    label = (
      <>
        <span className="status-dot bad" />
        Not signed in
      </>
    )
  }

  if (!onClick) {
    return (
      <span className={className ? `chip ${className}` : 'chip'} title={title}>
        {label}
      </span>
    )
  }
  return (
    <button
      type="button"
      className={className ? `chip chip-button ${className}` : 'chip chip-button'}
      title={checking ? undefined : 'Click to re-check session'}
      disabled={checking || !account}
      onClick={onClick}
    >
      {label}
    </button>
  )
}
