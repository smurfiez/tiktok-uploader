import type { DragEvent } from 'react'
import type { AccountSummary, ThemeMode } from '@tiktok-uploader/core'
import {
  CookieIcon,
  DownloadIcon,
  EditIcon,
  GridIcon,
  HelpCircleIcon,
  LogInIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  SettingsIcon,
  SunIcon,
  TrashIcon
} from './Icons'

const THEMES: { value: ThemeMode; label: string; icon: typeof SunIcon }[] = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon }
]

export interface SidebarProps {
  accounts: AccountSummary[]
  visibleAccounts: AccountSummary[]
  account?: AccountSummary
  accountId: string
  overview: boolean
  runningAccounts: Set<string>
  dropTarget: string | null
  filter: string
  theme: ThemeMode
  busy: boolean
  onFilter: (value: string) => void
  onSelect: (id: string) => void
  onOverview: () => void
  onAdd: () => void
  onAccountDragOver: (id: string) => void
  onAccountDragLeave: (id: string) => void
  onAccountDrop: (e: DragEvent<HTMLButtonElement>, account: AccountSummary) => void
  onCancelQueued: (id: string) => void
  onSignIn: () => void
  onImport: () => void
  onExport: () => void
  onEdit: () => void
  onDelete: () => void
  onTheme: (theme: ThemeMode) => void
  onSettings: () => void
  onOpenHelp: () => void
}

export function Sidebar({
  accounts,
  visibleAccounts,
  account,
  accountId,
  overview,
  runningAccounts,
  dropTarget,
  filter,
  theme,
  busy,
  onFilter,
  onSelect,
  onOverview,
  onAdd,
  onAccountDragOver,
  onAccountDragLeave,
  onAccountDrop,
  onCancelQueued,
  onSignIn,
  onImport,
  onExport,
  onEdit,
  onDelete,
  onTheme,
  onSettings,
  onOpenHelp
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <svg
          className="brand-icon"
          viewBox="0 0 1024 1024"
          width="20"
          height="20"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id="brand-tile-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1c1b26" />
              <stop offset="100%" stopColor="#0d0c11" />
            </linearGradient>
            <g id="brand-emblem" fill="none" strokeWidth="76" strokeLinecap="round" strokeLinejoin="round">
              <path d="M 340 456 L 512 276 L 684 456" />
              <path d="M 512 288 L 512 604" />
              <path d="M 288 612 L 288 684 Q 288 740 344 740 L 680 740 Q 736 740 736 684 L 736 612" />
            </g>
          </defs>
          <rect x="64" y="64" width="896" height="896" rx="200" fill="url(#brand-tile-bg)" />
          <use href="#brand-emblem" transform="translate(-16, -12)" stroke="#25f4ee" />
          <use href="#brand-emblem" transform="translate(16, 12)" stroke="#fe2c55" />
          <use href="#brand-emblem" stroke="#ffffff" />
          <rect
            x="66"
            y="66"
            width="892"
            height="892"
            rx="198"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.1"
            strokeWidth="4"
          />
        </svg>
        TikTok Uploader
      </div>

      <button
        type="button"
        className={overview ? 'account-item all-accounts active' : 'account-item all-accounts'}
        onClick={onOverview}
      >
        <GridIcon size={14} />
        <span className="account-name">All Accounts</span>
        <span className="account-count">{accounts.length}</span>
      </button>

      <div className="section-title">
        ACCOUNTS
        <button type="button" className="icon-btn" aria-label="Add account" title="Add account" onClick={onAdd}>
          <PlusIcon size={13} />
        </button>
      </div>

      {accounts.length >= 5 ? (
        <div className="sidebar-search">
          <input
            type="search"
            value={filter}
            placeholder="Filter accounts…"
            aria-label="Filter accounts"
            onChange={(e) => onFilter(e.target.value)}
          />
        </div>
      ) : null}

      <div className="account-list">
        {visibleAccounts.map((item) => {
          const dotClass =
            item.running || runningAccounts.has(item.id)
              ? 'status-dot running'
              : item.locked
                ? 'status-dot locked'
                : item.signedIn
                  ? 'status-dot ok'
                  : 'status-dot off'
          const active = item.id === accountId && !overview
          return (
            <div key={item.id} className="account-row">
              <button
                type="button"
                className={`account-item${active ? ' active' : ''}${dropTarget === item.id ? ' drop-target' : ''}`}
                title={item.label}
                onClick={() => onSelect(item.id)}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onAccountDragOver(item.id)
                }}
                onDragLeave={(e) => {
                  e.stopPropagation()
                  onAccountDragLeave(item.id)
                }}
                onDrop={(e) => onAccountDrop(e, item)}
              >
                <span className={dotClass} />
                {item.color ? <span className={`account-color color-${item.color}`} /> : null}
                <span className="account-name">{item.label}</span>
                <span className="account-badges">
                  {item.failedCount > 0 ? <span className="account-badge bad">{`!${item.failedCount}`}</span> : null}
                  {item.pendingCount > 0 ? <span className="account-badge">{item.pendingCount}</span> : null}
                  {item.queued ? <span className="account-badge warn">Queued</span> : null}
                </span>
              </button>
              {item.queued && !item.running ? (
                <button
                  type="button"
                  className="btn danger sm account-cancel"
                  title="Cancel queued run"
                  aria-label={`Cancel queued run for ${item.label}`}
                  onClick={() => onCancelQueued(item.id)}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          )
        })}
      </div>

      <div className="account-actions">
        <div className="account-actions-primary">
          <button type="button" className="btn" onClick={onSignIn} disabled={!account || busy || account.locked}>
            <LogInIcon />
            Sign In
          </button>
          <button
            type="button"
            className="btn"
            title="Import Chrome Cookies"
            onClick={onImport}
            disabled={!account || account.locked}
          >
            <CookieIcon />
            Cookies
          </button>
        </div>
        <div className="account-actions-secondary">
          <button type="button" className="btn ghost sm" onClick={onExport} disabled={!account || account.locked}>
            <DownloadIcon />
            Export
          </button>
          <button type="button" className="btn ghost sm" onClick={onEdit} disabled={!account}>
            <EditIcon />
            Edit
          </button>
          <button type="button" className="btn danger sm" onClick={onDelete} disabled={!account || account.locked}>
            <TrashIcon />
            Delete
          </button>
        </div>
      </div>

      <div className="sidebar-footer">
        <div className="segmented" role="group" aria-label="Theme">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              className={theme === value ? 'seg-btn active' : 'seg-btn'}
              aria-pressed={theme === value}
              onClick={() => onTheme(value)}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
        <div className="sidebar-footer-row">
          <button type="button" className="btn" onClick={onSettings}>
            <SettingsIcon />
            Settings
          </button>
          <button type="button" className="btn" onClick={onOpenHelp} title="Help Center (F1)">
            <HelpCircleIcon />
            Help
          </button>
        </div>
      </div>
    </aside>
  )
}
