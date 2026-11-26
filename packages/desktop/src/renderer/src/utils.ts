import type { Job, JobStatus, Settings, Visibility } from '@tiktok-uploader/core'

/** Feed preview truncation point. Mirrors core MAX_DESCRIPTION_LENGTH. */
export const SOFT_LIMIT = 150
/** Hard TikTok description cap. Mirrors core MAX_DESCRIPTION_HARD. */
export const HARD_LIMIT = 2200
/** Minimum lead time for a scheduled post. */
export const MIN_LEAD_MINUTES = 20

export const VISIBILITIES: { value: Visibility; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'friends', label: 'Friends' },
  { value: 'private', label: 'Private' }
]

export const STATUS_LABEL: Record<JobStatus, string> = {
  pending: 'Pending',
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  skipped: 'Skipped'
}

export interface WizardDecision {
  open: boolean
  /** Existing install: mark onboarding complete without showing anything. */
  migrate: boolean
}

/**
 * A new install (no accounts) opens the setup wizard. An install that already has
 * accounts predates the wizard, so it is marked complete instead of nagging.
 */
export function shouldShowWizard(
  accounts: readonly { id: string }[],
  settings: Pick<Settings, 'onboardingCompleted'>
): WizardDecision {
  if (!accounts.length) return { open: !settings.onboardingCompleted, migrate: false }
  if (settings.onboardingCompleted === undefined) return { open: false, migrate: true }
  return { open: false, migrate: false }
}

export interface LogLine {
  ts: string
  message: string
  level: 'info' | 'error'
}

export interface ToastItem {
  id: string
  message: string
  tone: 'info' | 'ok' | 'error'
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function localInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function isoToLocal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : localInput(d)
}

export function localToIso(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export function stamp(): string {
  return new Date().toLocaleTimeString(undefined, { hour12: false })
}

export function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path
}

/** Uppercased extension without the dot, e.g. `MP4`; empty when there is none. */
export function fileExt(path: string): string {
  return baseName(path).match(/\.([^.]+)$/)?.[1].toUpperCase() ?? ''
}

export function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Lock chip label: only the CLI's queue and doctor runs may claim "Locked by CLI". */
export function lockLabel(source?: string): string {
  if (source === 'desktop') return 'Busy (sync/login)'
  if (source === 'queue' || source === 'doctor') return 'Locked by CLI'
  return source ? `Locked by ${source}` : 'Locked by another process'
}

/** A failure the user can clear by solving a captcha or signing in. */
export function isAuthFailure(error?: string): boolean {
  return Boolean(error && /captcha|login|expired|signed in/i.test(error))
}

export function newJob(
  path: string,
  title: string,
  defaults: { visibility: Visibility; aiLabel: boolean },
  hasSidecar?: boolean
): Job {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    videoPath: path,
    description: title,
    schedule: null,
    visibility: defaults.visibility,
    draft: false,
    aiLabel: defaults.aiLabel,
    comment: true,
    duet: true,
    stitch: true,
    status: 'pending',
    hasSidecar
  }
}

export function formatWhen(iso: string | null): string {
  if (!iso) return 'post now'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? 'post now' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function validateRowSchedule(
  iso: string | null,
  maxScheduleDays: number,
  now = new Date()
): { level: 'error' | 'warn'; text: string } | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  if (d.getTime() < now.getTime() + MIN_LEAD_MINUTES * 60 * 1000) {
    return { level: 'error', text: `Must be at least ${MIN_LEAD_MINUTES} min ahead` }
  }
  if (d.getTime() > now.getTime() + maxScheduleDays * 24 * 60 * 60 * 1000) {
    return { level: 'error', text: `Exceeds ${maxScheduleDays}-day limit` }
  }
  if (d.getMinutes() % 5 !== 0) return { level: 'warn', text: 'Will round to 5-min mark' }
  return null
}

const DEFAULT_BULK_EVERY = '12h'
const GRID_MINUTES = 5
const FIX_LEAD_MINUTES = 30
// Same shapes core's parseDuration accepts, so a repaired schedule matches the CLI.
const DURATION = /^(\d+(?:\.\d+)?)\s*(s|m|h|d)$/i
const UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }

function roundUpToGrid(date: Date): Date {
  const rounded = new Date(date)
  rounded.setSeconds(0, 0)
  const rest = rounded.getMinutes() % GRID_MINUTES
  if (rest) rounded.setMinutes(rounded.getMinutes() + GRID_MINUTES - rest, 0, 0)
  return rounded
}

/** Interval for schedule repair, clamped to TikTok's 5-minute grid. */
export function bulkInterval(every: string | undefined): number {
  // Core's parseDuration lives in Node-land; the renderer only needs these units.
  const match = DURATION.exec(every?.trim() || DEFAULT_BULK_EVERY)
  const ms = match ? Number(match[1]) * UNIT_MS[match[2].toLowerCase() as keyof typeof UNIT_MS] : 0
  return Math.max(ms || UNIT_MS.h * 12, GRID_MINUTES * 60_000)
}

const REPAIRABLE: JobStatus[] = ['pending', 'running', 'failed']

/**
 * Moves every active row whose schedule is invalid (past the lead time or beyond
 * the horizon) onto a fresh grid slot starting at `now + 30m`, one `every` apart.
 * Valid rows, finished rows and slots that would overflow the horizon are
 * returned untouched.
 */
export function shiftInvalidSchedules(
  jobs: Job[],
  every: string | undefined,
  maxDays: number,
  now = new Date()
): Job[] {
  const interval = bulkInterval(every)
  const horizon = now.getTime() + maxDays * 24 * 60 * 60 * 1000
  let slot = roundUpToGrid(new Date(now.getTime() + FIX_LEAD_MINUTES * 60_000)).getTime()
  return jobs.map((job) => {
    if (!REPAIRABLE.includes(job.status)) return job
    if (validateRowSchedule(job.schedule, maxDays, now)?.level !== 'error') return job
    if (slot > horizon) return job
    const next: Job = { ...job, schedule: new Date(slot).toISOString() }
    slot = roundUpToGrid(new Date(slot + interval)).getTime()
    return next
  })
}

/** Appends `#tag` words once, skipping tags already in the caption; caps at 2200. */
export function appendHashtags(caption: string, input: string): string {
  const tags = input
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#+/, ''))
    .filter(Boolean)
  const seen = new Set((caption.toLowerCase().match(/#[\w]+/g) ?? []).map((tag) => tag.slice(1)))
  const fresh: string[] = []
  for (const tag of tags) {
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    fresh.push(`#${tag}`)
  }
  if (!fresh.length) return caption
  const base = caption.trimEnd()
  return `${base ? `${base} ` : ''}${fresh.join(' ')}`.slice(0, HARD_LIMIT)
}

export function detectCookieFormat(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) return 'JSON cookies'
  if (trimmed.split(/\r?\n/).some((line) => line.split('\t').length >= 7)) return 'Netscape cookies.txt'
  if (trimmed.includes('=')) return 'Cookie header'
  if (!/\s/.test(trimmed) && trimmed.length >= 8) return 'sessionid token'
  return null
}
