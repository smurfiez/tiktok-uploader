import { memo } from 'react'
import type { Job, Visibility } from '@tiktok-uploader/core'
import {
  SOFT_LIMIT,
  HARD_LIMIT,
  VISIBILITIES,
  STATUS_LABEL,
  baseName,
  fileExt,
  formatWhen,
  isoToLocal,
  localToIso,
  validateRowSchedule
} from '../utils'
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, CloseIcon, CopyPlusIcon, FilmIcon, TrashIcon } from './Icons'

/** Failures a human can clear by hand in a visible browser. */
const RECOVERABLE = /captcha|login|expired|signed in/i

export interface JobRowProps {
  job: Job
  maxScheduleDays: number
  canMoveUp: boolean
  canMoveDown: boolean
  selected: boolean
  onSelect: (id: string, checked: boolean) => void
  onChange: (id: string, patch: Partial<Job>) => void
  onRemove: (id: string) => void
  onMove: (id: string, delta: number) => void
  onCopyToAccounts?: (id: string) => void
  onRetryVisible: (id: string) => void
}

interface PillProps {
  label: string
  active: boolean
  onToggle: () => void
  variant?: string
  title?: string
}

function Pill({ label, active, onToggle, variant, title }: PillProps) {
  return (
    <button
      type="button"
      className={variant ? `option-pill ${variant}` : 'option-pill'}
      aria-pressed={active}
      title={title}
      onClick={onToggle}
    >
      {active ? <CheckIcon size={12} /> : null}
      {label}
    </button>
  )
}

export const JobRow = memo(function JobRow({
  job,
  maxScheduleDays,
  canMoveUp,
  canMoveDown,
  selected,
  onSelect,
  onChange,
  onRemove,
  onMove,
  onCopyToAccounts,
  onRetryVisible
}: JobRowProps) {
  const name = baseName(job.videoPath)
  const length = job.description.length
  const scheduleDisabled = job.draft || job.visibility === 'private'
  const disabledReason = job.draft ? 'Drafts cannot be scheduled' : 'Private posts cannot be scheduled'
  const check = validateRowSchedule(job.schedule, maxScheduleDays)
  const screenshot = job.screenshot
  const recoverable = job.status === 'failed' && Boolean(job.error && RECOVERABLE.test(job.error))

  // Every callback is id-based so the parent can pass stable functions.
  const change = (patch: Partial<Job>) => onChange(job.id, patch)

  const setVisibility = (visibility: Visibility) => {
    if (visibility === 'private' && job.schedule) change({ visibility, schedule: null })
    else change({ visibility })
  }

  return (
    <tr className="job-row">
      <td className="select-cell">
        <input
          type="checkbox"
          className="row-check"
          checked={selected}
          aria-label={`Select ${name}`}
          onChange={(e) => onSelect(job.id, e.target.checked)}
        />
      </td>
      <td className="video-cell">
        <span className="video-thumb">
          <FilmIcon />
        </span>
        <strong title={job.videoPath}>{name}</strong>
        <span className="ext-tag">{fileExt(job.videoPath)}</span>
      </td>

      <td className="caption-cell">
        <textarea
          className="caption-input"
          rows={3}
          value={job.description}
          aria-label={`Caption for ${name}`}
          placeholder="Write a caption"
          onChange={(e) => change({ description: e.target.value })}
        />
        <div className="caption-meta">
          {job.hasSidecar ? (
            <span className="badge txt" title="Caption loaded from the .txt sidecar">
              TXT
            </span>
          ) : null}
          <span className="char-count">
            {length} / {length > HARD_LIMIT ? HARD_LIMIT : SOFT_LIMIT}
          </span>
          {length > HARD_LIMIT ? (
            <span className="badge error">Over hard limit</span>
          ) : length > SOFT_LIMIT ? (
            <span className="badge warn">Over preview limit</span>
          ) : null}
        </div>
      </td>

      <td className="schedule-cell">
        <div className="schedule-input-wrap">
          <input
            type="datetime-local"
            className="datetime-input"
            value={isoToLocal(job.schedule)}
            disabled={scheduleDisabled}
            aria-label={`Schedule for ${name}`}
            title={scheduleDisabled ? disabledReason : undefined}
            onChange={(e) => change({ schedule: localToIso(e.target.value) })}
          />
          {job.schedule && !scheduleDisabled ? (
            <button
              type="button"
              className="clear-btn"
              title="Clear schedule (post now)"
              aria-label="Clear schedule"
              onClick={() => change({ schedule: null })}
            >
              <CloseIcon size={12} />
            </button>
          ) : null}
        </div>
        <div className="hint">{scheduleDisabled ? disabledReason : formatWhen(job.schedule)}</div>
        {check ? <span className={`schedule-badge ${check.level}`}>{check.text}</span> : null}
      </td>

      <td className="settings-cell">
        <select
          className="visibility-select"
          value={job.visibility}
          aria-label={`Visibility for ${name}`}
          onChange={(e) => setVisibility(e.target.value as Visibility)}
        >
          {VISIBILITIES.map((v) => (
            <option key={v.value} value={v.value}>
              {v.label}
            </option>
          ))}
        </select>
        <div className="option-pills">
          <Pill
            label="Draft"
            variant="draft"
            active={job.draft}
            title="Save as draft: scheduling is not allowed"
            onToggle={() => change({ draft: !job.draft, schedule: !job.draft ? null : job.schedule })}
          />
          <Pill label="AI" active={job.aiLabel} onToggle={() => change({ aiLabel: !job.aiLabel })} />
          <Pill label="Comment" active={job.comment} onToggle={() => change({ comment: !job.comment })} />
          <Pill label="Duet" active={job.duet} onToggle={() => change({ duet: !job.duet })} />
          <Pill label="Stitch" active={job.stitch} onToggle={() => change({ stitch: !job.stitch })} />
        </div>
      </td>

      <td className="status-cell">
        <span className={`status-pill ${job.status}`}>
          <span className="status-dot" aria-hidden="true" />
          {STATUS_LABEL[job.status]}
        </span>
        {job.error ? (
          <div className="row-error">
            {job.error}
            {screenshot ? (
              <button
                type="button"
                className="screenshot-link"
                aria-label={`Open failure screenshot ${baseName(screenshot)}`}
                onClick={() => void window.api.reveal(screenshot)}
              >
                {baseName(screenshot)}
              </button>
            ) : null}
            {recoverable ? (
              <button
                type="button"
                className="retry-visible"
                title="Open a visible browser so you can clear the captcha or sign in"
                onClick={() => onRetryVisible(job.id)}
              >
                Retry with browser visible
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="row-actions">
          <button
            type="button"
            className="btn ghost sm move-btn"
            title="Move up"
            aria-label={`Move ${name} up`}
            disabled={!canMoveUp || job.status === 'running'}
            onClick={() => onMove(job.id, -1)}
          >
            <ChevronRightIcon className="rotate-up" />
          </button>
          <button
            type="button"
            className="btn ghost sm move-btn"
            title="Move down"
            aria-label={`Move ${name} down`}
            disabled={!canMoveDown || job.status === 'running'}
            onClick={() => onMove(job.id, 1)}
          >
            <ChevronDownIcon />
          </button>
          {onCopyToAccounts ? (
            <button
              type="button"
              className="btn ghost sm"
              title="Copy to accounts"
              aria-label="Copy to accounts"
              onClick={() => onCopyToAccounts(job.id)}
            >
              <CopyPlusIcon />
            </button>
          ) : null}
          <button
            type="button"
            className="remove-btn"
            aria-label="Remove row"
            disabled={job.status === 'running'}
            onClick={() => onRemove(job.id)}
          >
            <TrashIcon />
          </button>
        </div>
      </td>
    </tr>
  )
})
