import type { ReactNode } from 'react'
import type { AccountSummary, Job } from '@tiktok-uploader/core'
import { CheckIcon, FolderIcon, PlusIcon, RefreshIcon, TrashIcon, UploadCloudIcon } from './Icons'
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
  /** Present only when a second account exists to copy a job into. */
  onCopyToAccounts?: (id: string) => void
  onChangeJob: (id: string, patch: Partial<Job>) => void
  onRemoveJob: (id: string) => void
  onRequeue: (job: Job) => void
  onClearFinished: () => void
  onAddVideos: () => void
  onAddFolder: () => void
  onToggleSubfolders: () => void
  onScanFolder: () => void
  onBulkSchedule: () => void
  onRetryFailed: () => void
  onSignIn: () => void
  onImportCookies: () => void
  /** The TikTok Library tab body, owned by App. */
  children: ReactNode
}

const tableHead = (
  <thead>
    <tr className="queue-header">
      <th scope="col">Video</th>
      <th scope="col">Caption</th>
      <th scope="col">Schedule</th>
      <th scope="col">Settings</th>
      <th scope="col">Status</th>
    </tr>
  </thead>
)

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
  onCopyToAccounts,
  onChangeJob,
  onRemoveJob,
  onRequeue,
  onClearFinished,
  onAddVideos,
  onAddFolder,
  onToggleSubfolders,
  onScanFolder,
  onBulkSchedule,
  onRetryFailed,
  onSignIn,
  onImportCookies,
  children
}: QueueWorkspaceProps) {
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
                  {tableHead}
                  <tbody>
                    {activeJobs.map((item) => (
                      <JobRow
                        key={item.id}
                        job={item}
                        maxScheduleDays={maxScheduleDays}
                        onChange={onChangeJob}
                        onRemove={onRemoveJob}
                        onCopyToAccounts={onCopyToAccounts}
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
                  {tableHead}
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
