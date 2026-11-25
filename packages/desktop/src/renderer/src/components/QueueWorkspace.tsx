import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AccountSummary, Job, Visibility } from '@tiktok-uploader/core'
import {
  MIN_LEAD_MINUTES,
  VISIBILITIES,
  appendHashtags,
  validateRowSchedule
} from '../utils'
import { AlertIcon, CheckIcon, CloseIcon, FolderIcon, PlusIcon, RefreshIcon, TrashIcon, UploadCloudIcon } from './Icons'
import { CompletedRow } from './CompletedRow'
import { JobRow } from './JobRow'

export type WorkspaceTab = 'queue' | 'completed' | 'library'

export interface QueueWorkspaceProps {
  tab: WorkspaceTab
  onTab: (tab: WorkspaceTab) => void
  activeJobs: Job[]
  completedJobs: Job[]
  scheduledCount: number
  libraryCount: number | null
  account?: AccountSummary
  maxScheduleDays: number
  recursiveFolder: boolean
  schedulableCount: number
  signedOut: boolean
  /** Show the inline signed-out banner below the tabs. */
  showSignedOutBanner: boolean
  onDismissSignedOut: () => void
  /** Present only when a second account exists to copy jobs into. */
  onCopyToAccounts?: (ids: string[]) => void
  onChangeJob: (id: string, patch: Partial<Job>) => void
  onRemoveJob: (id: string) => void
  onMoveJob: (id: string, delta: number) => void
  onFixSchedules: () => void
  onRequeue: (job: Job) => void
  onClearFinished: () => void
  onAddVideos: () => void
  onAddFolder: () => void
  onToggleSubfolders: () => void
  onScanFolder: () => void
  onBulkSchedule: () => void
  onRetryFailed: () => void
  onRetryVisible: (id: string) => void
  onSignIn: () => void
  onImportCookies: () => void
  /** The TikTok Library tab body, owned by App. */
  children: ReactNode
}

type FlagKey = 'aiLabel' | 'draft' | 'comment' | 'duet' | 'stitch'

const FLAGS: { key: FlagKey; label: string }[] = [
  { key: 'aiLabel', label: 'AI' },
  { key: 'draft', label: 'Draft' },
  { key: 'comment', label: 'Comment' },
  { key: 'duet', label: 'Duet' },
  { key: 'stitch', label: 'Stitch' }
]

interface SelectAllBoxProps {
  checked: boolean
  indeterminate: boolean
  onChange: (checked: boolean) => void
}

function SelectAllBox({ checked, indeterminate, onChange }: SelectAllBoxProps) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])
  return (
    <input
      ref={ref}
      type="checkbox"
      className="row-check"
      checked={checked}
      aria-label="Select all queue rows"
      onChange={(e) => onChange(e.target.checked)}
    />
  )
}

interface QueueHeadProps {
  selectable?: boolean
  allSelected?: boolean
  someSelected?: boolean
  onSelectAll?: (checked: boolean) => void
}

function QueueHead({ selectable, allSelected, someSelected, onSelectAll }: QueueHeadProps) {
  return (
    <thead>
      <tr className="queue-header">
        {selectable ? (
          <th scope="col" className="select-cell">
            <SelectAllBox
              checked={Boolean(allSelected)}
              indeterminate={Boolean(someSelected && !allSelected)}
              onChange={(checked) => onSelectAll?.(checked)}
            />
          </th>
        ) : null}
        <th scope="col" className="video-cell">
          Video
        </th>
        <th scope="col" className="caption-cell">
          Caption
        </th>
        <th scope="col" className="schedule-cell">
          Schedule
        </th>
        <th scope="col" className="settings-cell">
          Settings
        </th>
        <th scope="col" className="status-cell">
          Status
        </th>
      </tr>
    </thead>
  )
}

export function QueueWorkspace({
  tab,
  onTab,
  activeJobs,
  completedJobs,
  scheduledCount,
  libraryCount,
  account,
  maxScheduleDays,
  recursiveFolder,
  schedulableCount,
  signedOut,
  showSignedOutBanner,
  onDismissSignedOut,
  onCopyToAccounts,
  onChangeJob,
  onRemoveJob,
  onMoveJob,
  onFixSchedules,
  onRequeue,
  onClearFinished,
  onAddVideos,
  onAddFolder,
  onToggleSubfolders,
  onScanFolder,
  onBulkSchedule,
  onRetryFailed,
  onRetryVisible,
  onSignIn,
  onImportCookies,
  children
}: QueueWorkspaceProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [hashtagOpen, setHashtagOpen] = useState(false)
  const [hashtagInput, setHashtagInput] = useState('')
  const hashtagsRef = useRef<HTMLDivElement>(null)

  const selected = useMemo(() => activeJobs.filter((job) => selectedIds.has(job.id)), [activeJobs, selectedIds])
  const allSelected = activeJobs.length > 0 && selected.length === activeJobs.length
  const someSelected = selected.length > 0 && !allSelected
  const badSchedules = activeJobs.filter(
    (job) => validateRowSchedule(job.schedule, maxScheduleDays)?.level === 'error'
  ).length

  const toggleRow = useCallback((id: string, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])

  /** Adapts the bulk callback to the id-based prop JobRow memoizes on. */
  const copyRow = useCallback((id: string) => onCopyToAccounts?.([id]), [onCopyToAccounts])

  // Escape or a click outside closes the hashtag popover.
  useEffect(() => {
    if (!hashtagOpen) return
    const onDown = (event: MouseEvent) => {
      if (!hashtagsRef.current?.contains(event.target as Node)) setHashtagOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHashtagOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [hashtagOpen])

  useEffect(() => {
    if (selected.length) return
    setHashtagOpen(false)
    setHashtagInput('')
  }, [selected.length])

  const selectAll = useCallback(
    (checked: boolean) => setSelectedIds(new Set(checked ? activeJobs.map((job) => job.id) : [])),
    [activeJobs]
  )

  const bulkPatch = (patch: Partial<Job>) => {
    for (const job of selected) onChangeJob(job.id, patch)
  }

  const toggleFlag = (key: FlagKey) => {
    const value = !selected.every((job) => job[key])
    const patch: Partial<Job> = {}
    patch[key] = value
    bulkPatch(patch)
  }

  const appendTags = () => {
    const tags = hashtagInput.trim()
    if (!tags) return
    for (const job of selected) onChangeJob(job.id, { description: appendHashtags(job.description, tags) })
    setHashtagInput('')
    setHashtagOpen(false)
  }

  const removeSelected = () => {
    const removable = selected.filter((job) => job.status !== 'running')
    for (const job of removable) onRemoveJob(job.id)
    setSelectedIds(new Set())
  }

  return (
    <>
      <nav className="workspace-tabs" role="tablist" aria-label="Workspace views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'queue'}
          className={`workspace-tab${tab === 'queue' ? ' active' : ''}`}
          onClick={() => onTab('queue')}
        >
          Queue
          <span className="tab-count">{activeJobs.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'completed'}
          className={`workspace-tab${tab === 'completed' ? ' active' : ''}`}
          onClick={() => onTab('completed')}
        >
          Completed
          <span className="tab-count">{completedJobs.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'library'}
          className={`workspace-tab${tab === 'library' ? ' active' : ''}`}
          onClick={() => onTab('library')}
        >
          TikTok Library
          {libraryCount !== null ? <span className="tab-count">{libraryCount}</span> : null}
        </button>
      </nav>

      {showSignedOutBanner ? (
        <div className="signed-out-banner" role="note">
          <AlertIcon size={14} />
          <span>This account isn&apos;t signed in to TikTok yet.</span>
          <button type="button" className="btn primary sm" onClick={onSignIn}>
            Sign In
          </button>
          <button type="button" className="btn ghost sm" onClick={onImportCookies}>
            Import Chrome Cookies
          </button>
          <span className="spacer" />
          <button
            type="button"
            className="icon-btn"
            title="Dismiss"
            aria-label="Dismiss signed-out banner"
            onClick={onDismissSignedOut}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      ) : null}

      {tab === 'queue' ? (
        <>
          <div className="sub-toolbar">
            <button type="button" className="btn" onClick={onAddVideos} disabled={!account}>
              <PlusIcon />
              Add Videos
            </button>
            <button type="button" className="btn" onClick={onAddFolder} disabled={!account}>
              <FolderIcon />
              Add Folder
            </button>
            <button
              type="button"
              className="option-pill"
              aria-pressed={recursiveFolder}
              title="Include videos inside nested subfolders when adding or dropping folders"
              onClick={onToggleSubfolders}
            >
              {recursiveFolder ? <CheckIcon size={12} /> : null}
              Subfolders
            </button>
            {account?.sourceFolder ? (
              <button type="button" className="btn" title={account.sourceFolder} onClick={onScanFolder}>
                <RefreshIcon />
                Scan Folder
              </button>
            ) : null}
            <button type="button" className="btn" onClick={onBulkSchedule} disabled={!schedulableCount}>
              Bulk Schedule
            </button>
            {activeJobs.some((job) => job.status === 'failed') ? (
              <button type="button" className="btn" onClick={onRetryFailed}>
                Retry Failed
              </button>
            ) : null}
            <span className="spacer" />
            <span className="stats">
              <span>
                <b>{activeJobs.length}</b> active
              </span>
              <span>
                <b>{scheduledCount}</b> scheduled
              </span>
              <span>
                <b>{completedJobs.length}</b> done
              </span>
            </span>
          </div>

          {selected.length ? (
            <div className="bulk-bar" role="region" aria-label="Bulk actions">
              <span className="bulk-count">{selected.length} selected</span>
              <select
                className="visibility-select bulk-visibility"
                aria-label="Set visibility for selected rows"
                value=""
                onChange={(e) => {
                  if (e.target.value) bulkPatch({ visibility: e.target.value as Visibility })
                }}
              >
                <option value="">Visibility…</option>
                {VISIBILITIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              {FLAGS.map((flag) => (
                <button
                  key={flag.key}
                  type="button"
                  className={flag.key === 'draft' ? 'option-pill draft' : 'option-pill'}
                  aria-pressed={selected.every((job) => job[flag.key])}
                  aria-label={`Toggle ${flag.label} on selected rows`}
                  onClick={() => toggleFlag(flag.key)}
                >
                  {flag.label}
                </button>
              ))}
              <div className="bulk-hashtags" ref={hashtagsRef}>
                <button
                  type="button"
                  className="btn ghost sm"
                  aria-expanded={hashtagOpen}
                  aria-label="Append hashtags to selected rows"
                  onClick={() => setHashtagOpen((open) => !open)}
                >
                  Append Hashtags…
                </button>
                {hashtagOpen ? (
                  <div className="bulk-popover" role="group" aria-label="Append hashtags">
                    <input
                      type="text"
                      value={hashtagInput}
                      placeholder="#fyp #brand"
                      aria-label="Hashtags to append"
                      autoFocus
                      onChange={(e) => setHashtagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') appendTags()
                      }}
                    />
                    <div className="bulk-popover-actions">
                      <button type="button" className="btn ghost sm" onClick={() => setHashtagOpen(false)}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={!hashtagInput.trim()}
                        onClick={appendTags}
                      >
                        Append
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="btn ghost sm"
                aria-label="Clear schedules on selected rows"
                onClick={() => bulkPatch({ schedule: null })}
              >
                Clear Schedules
              </button>
              {onCopyToAccounts ? (
                <button
                  type="button"
                  className="btn ghost sm"
                  aria-label="Copy selected rows to accounts"
                  onClick={() => onCopyToAccounts(selected.map((job) => job.id))}
                >
                  Copy to Accounts
                </button>
              ) : null}
              <button type="button" className="btn danger sm" onClick={removeSelected}>
                <TrashIcon />
                Remove Selected
              </button>
            </div>
          ) : null}

          {badSchedules ? (
            <div
              className="queue-warning"
              role="note"
              title={`Schedules need ${MIN_LEAD_MINUTES}+ minutes of lead and must stay inside ${maxScheduleDays} days; rows that cannot fit the window stay invalid.`}
            >
              <AlertIcon size={14} />
              <span aria-live="polite">
                {badSchedules} row{badSchedules === 1 ? '' : 's'} with invalid schedules
              </span>
              <button type="button" className="btn ghost sm" onClick={onFixSchedules}>
                Fix Invalid Schedules
              </button>
            </div>
          ) : null}

          {activeJobs.length === 0 ? (
            <div className="empty-card">
              <UploadCloudIcon size={28} />
              <h2>{completedJobs.length ? 'All caught up' : 'No videos queued'}</h2>
              <p>
                {completedJobs.length
                  ? `${completedJobs.length} completed video${completedJobs.length === 1 ? '' : 's'} in the Completed tab.`
                  : 'Drop videos or a folder anywhere in this window, or add them here.'}
              </p>
              <div className="empty-actions">
                <button type="button" className="btn primary" onClick={onAddVideos}>
                  <PlusIcon />
                  Add Videos
                </button>
                <button type="button" className="btn" onClick={onAddFolder}>
                  <FolderIcon />
                  Add Folder
                </button>
                {completedJobs.length ? (
                  <button type="button" className="btn" onClick={() => onTab('completed')}>
                    View Completed
                  </button>
                ) : null}
              </div>
              {signedOut ? (
                <div className="hint">
                  Need to connect this account?{' '}
                  <button type="button" className="text-link" onClick={onSignIn}>
                    Sign In
                  </button>{' '}
                  or{' '}
                  <button type="button" className="text-link" onClick={onImportCookies}>
                    Import Chrome Cookies
                  </button>
                  .
                </div>
              ) : null}
            </div>
          ) : (
            <div className="queue-surface">
              <div className="queue-scroll">
                <table className="queue-table">
                  <QueueHead
                    selectable
                    allSelected={allSelected}
                    someSelected={someSelected}
                    onSelectAll={selectAll}
                  />
                  <tbody>
                    {activeJobs.map((item, index) => (
                      <JobRow
                        key={item.id}
                        job={item}
                        maxScheduleDays={maxScheduleDays}
                        canMoveUp={index > 0}
                        canMoveDown={index < activeJobs.length - 1}
                        selected={selectedIds.has(item.id)}
                        onSelect={toggleRow}
                        onChange={onChangeJob}
                        onRemove={onRemoveJob}
                        onMove={onMoveJob}
                        onCopyToAccounts={onCopyToAccounts ? copyRow : undefined}
                        onRetryVisible={onRetryVisible}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : tab === 'completed' ? (
        <>
          <div className="sub-toolbar">
            <span className="stats">
              <span>
                <b>{completedJobs.length}</b> completed
              </span>
            </span>
            <span className="spacer" />
            <button type="button" className="btn" onClick={onClearFinished} disabled={!completedJobs.length}>
              <TrashIcon />
              Clear All Completed
            </button>
          </div>

          {completedJobs.length === 0 ? (
            <div className="empty-card">
              <h2>No completed uploads yet</h2>
              <p>Videos appear here once they finish uploading or are skipped.</p>
              <div className="empty-actions">
                <button type="button" className="btn" onClick={() => onTab('queue')}>
                  View Queue
                </button>
              </div>
            </div>
          ) : (
            <div className="queue-surface">
              <div className="queue-scroll">
                <table className="queue-table">
                  <QueueHead />
                  <tbody>
                    {completedJobs.map((item) => (
                      <CompletedRow key={item.id} job={item} onRequeue={onRequeue} onRemove={onRemoveJob} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        children
      )}
    </>
  )
}
