/**
 * Help copy bundled with the renderer: no network fetch, no `dangerouslySetInnerHTML`,
 * so it renders offline and under the strict CSP in `main/index.ts`.
 */

export type HelpTab = 'quick' | 'scheduling' | 'troubleshooting' | 'system'

export const HELP_TABS: { id: HelpTab; label: string }[] = [
  { id: 'quick', label: 'Quick Start' },
  { id: 'scheduling', label: 'Scheduling & Rules' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
  { id: 'system', label: 'Shortcuts & System Info' }
]

export interface HelpStep {
  title: string
  body: string
}

export interface HelpCard {
  title: string
  body: string
  points?: string[]
}

export type HelpAction = 'settings' | 'data' | 'wizard'

export interface HelpEntry {
  symptom: string
  cause: string
  fix: string[]
  /** Opens the matching surface in the app; omitted when there is nothing to do. */
  action?: HelpAction
}

export interface ShortcutRow {
  keys: string[]
  label: string
}

export const QUICK_STEPS: HelpStep[] = [
  {
    title: 'Add an account',
    body: 'Each account gets its own browser profile, cookies and upload queue. Use + next to ACCOUNTS in the sidebar.'
  },
  {
    title: 'Sign in',
    body: 'Click Sign In and finish in the browser window — QR codes, 2FA and captcha all work there. Already have a session? Import Chrome cookies instead.'
  },
  {
    title: 'Add videos',
    body: 'Drop mp4/mov files or a folder into the workspace, or use Add Videos. A clip.mp4 + clip.txt pair uses the text file as the caption.'
  },
  {
    title: 'Bulk schedule',
    body: 'Bulk Schedule places every pending row on TikTok’s 5-minute grid: every 12h, with optional jitter and a quiet window.'
  },
  {
    title: 'Run the queue',
    body: 'Run uploads in the background and sets TikTok’s publish time. TikTok posts at that time even if the app is closed.'
  }
]

export const SCHEDULING_CARDS: HelpCard[] = [
  {
    title: 'Timing rules',
    body: 'Every slot is checked before the run starts.',
    points: [
      'Slots snap up to the next 5-minute mark.',
      'Slots need at least 20 minutes of lead time.',
      'Drafts and private rows are never scheduled.'
    ]
  },
  {
    title: 'Schedule horizon',
    body: 'Standard accounts can schedule 10 days ahead; TikTok Studio accounts get 30.',
    points: [
      'Settings → Schedule horizon sets the global default.',
      'Account Settings can override the horizon per account.',
      'If TikTok disables far dates, set it back to 10 days.'
    ]
  },
  {
    title: 'Every, jitter and quiet window',
    body: 'The same formats power Bulk Schedule and the CLI.',
    points: [
      'every: 30m, 12h, 1d — anything from 5m up.',
      'jitter: 15m adds a random ± offset to each slot.',
      'window: 09:00-21:00 keeps posts inside those hours; it may wrap midnight (22:00-02:00).'
    ]
  },
  {
    title: 'Captions',
    body: 'The caption comes from a sidecar .txt file, or from the filename.',
    points: [
      'clip.mp4 + clip.txt → the trimmed clip.txt contents (rows show a TXT pill).',
      'Otherwise the filename, with TikTok’s render prefix and underscores cleaned up.',
      'About 150 characters fit the feed preview; 2,200 is a hard limit.'
    ]
  },
  {
    title: 'Drafts and private posts',
    body: 'TikTok does not accept a publish time for either.',
    points: [
      'Draft rows are uploaded as drafts and left unscheduled.',
      'Private rows are never scheduled.',
      'Switching a row to draft or private clears its schedule.'
    ]
  },
  {
    title: 'Linked source folder',
    body: 'Point an account at a folder and Scan folder imports every new video it finds.',
    points: [
      'The folder is saved per account; Scan folder skips videos already queued.',
      'Include subfolders follows the account override, then the global setting.',
      'Hidden files, 0-byte files and unsupported types are skipped.'
    ]
  }
]

export const TROUBLESHOOTING: HelpEntry[] = [
  {
    symptom: 'No Chrome, Edge or Brave found',
    cause: 'No supported Chromium browser was detected, or the configured path is wrong.',
    fix: [
      'Install Google Chrome, Brave or Edge.',
      'Open Settings and check which browser was detected.',
      'Installed somewhere unusual? Pick the binary under Settings → Browser path.',
      'Re-run the Setup Wizard to check again.'
    ],
    action: 'settings'
  },
  {
    symptom: 'Not signed in, session expired, login redirect or captcha',
    cause: 'TikTok invalidated the session or is challenging this network. A headless upload cannot pass a captcha.',
    fix: [
      'Click Sign In and finish in the browser window — QR, 2FA and captcha all work there.',
      'Or import a fresh sessionid with Cookies → Import Chrome Cookies.',
      'Captcha during an upload? Turn on Show browser and retry the row.',
      'Use Check All Sessions to confirm the new session.'
    ],
    action: 'wizard'
  },
  {
    symptom: 'Account is locked by another process',
    cause: 'A cron run, a CLI command or another window currently owns that account’s browser profile.',
    fix: [
      'Open the data folder and look at profiles/<accountId>/account.lock — it records the pid and source.',
      'Let the run finish, or stop it: Stop in the app, Ctrl+C for the CLI.',
      'A stale lock with a dead pid is reclaimed automatically on the next run.',
      'Delete the lock only while no run is active, then retry.'
    ],
    action: 'data'
  },
  {
    symptom: 'A slot is rejected or a calendar date is disabled',
    cause: 'The time is under 20 minutes away, past the horizon, off the 5-minute grid, or the row is a draft/private post.',
    fix: [
      'Read the row badge: Must be at least 20 min ahead or Exceeds N-day limit.',
      'Click Fix Invalid Schedules to shift expired slots forward.',
      'Or pick a new time — the picker rounds to 5-minute marks.',
      'Check the horizon: 10 days standard, 30 days for TikTok Studio.',
      'Clear the draft or private flag before scheduling.'
    ],
    action: 'settings'
  },
  {
    symptom: 'Upload fails mid-form or hangs on processing',
    cause: 'TikTok changed its markup, the session died, the video is unreadable, or processing exceeded its timeout.',
    fix: [
      'Open the failure screenshot from the failed row and read what TikTok showed.',
      'Turn on Show browser and use Retry to watch the next attempt.',
      'Confirm the file still exists and is not 0 bytes.',
      'Use Retry Failed — successful rows are never uploaded twice.'
    ],
    action: 'data'
  },
  {
    symptom: 'TikTok Library sync says Access Denied or returns 0 videos',
    cause: 'TikTok is rate-limiting the network, the session is not valid for Studio, or the account genuinely has no posts.',
    fix: [
      'Wait a few minutes and sync again — Access Denied is temporary.',
      'Re-check the session (Check All Sessions or Sign In).',
      'Make sure no upload is running for the account; sync needs the profile.',
      'More than 50 posts? Use Load more after the first sync.'
    ],
    action: 'wizard'
  },
  {
    symptom: 'Captions are missing sidecar text',
    cause: 'The .txt sidecar is not next to the video, has the wrong name, is empty, or the row was added before the file existed.',
    fix: [
      'The sidecar must be <video>.txt in the same folder with the same base name: clip.mp4 → clip.txt.',
      'An empty file is ignored and the filename is used instead.',
      'A missing TXT pill means the caption came from the filename.',
      'Re-add the row (or edit the caption inline) after creating the sidecar.'
    ],
    action: 'data'
  },
  {
    symptom: 'Run All Ready skips accounts or an account stays Queued',
    cause: 'The account is signed out, locked, already running, has no runnable rows, or the parallel cap is reached.',
    fix: [
      'Check the Session and Queue columns on the overview.',
      'Queued means the cap is full — raise Max parallel accounts (default 2).',
      'Use Cancel on a queued account to remove it from the waiting line.',
      'Only done/skipped rows left? Re-queue them from Completed first.'
    ],
    action: 'settings'
  }
]

export const SYSTEM_CARDS: HelpCard[] = [
  {
    title: 'Data folder',
    body: 'Everything the app stores lives here: accounts.json, settings.json, per-account browser profiles, queues, failure screenshots and cached covers. Nothing is uploaded anywhere.'
  },
  {
    title: 'Browser path',
    body: 'The app drives your installed Chrome, Edge or Brave — there is no bundled browser. Settings → Browser path overrides auto-detection, and CHROME_PATH outranks both.'
  }
]

export function isMacPlatform(): boolean {
  return typeof navigator !== 'undefined' && /mac/i.test(navigator.userAgent)
}

export function shortcutRows(isMac: boolean): ShortcutRow[] {
  const mod = isMac ? 'Cmd' : 'Ctrl'
  return [
    { keys: [mod, '0'], label: 'All Accounts overview' },
    { keys: [mod, '1…9'], label: 'Open the 1st–9th visible account' },
    { keys: [mod, ','], label: 'Settings' },
    { keys: ['F1'], label: 'Help Center' },
    { keys: [mod, '/'], label: 'Help Center' },
    { keys: [mod, 'O'], label: 'Add videos' },
    { keys: [mod, 'Shift', 'O'], label: 'Add folder' },
    { keys: [mod, 'B'], label: 'Bulk Schedule' },
    { keys: [mod, 'L'], label: 'Toggle the Activity Log' },
    { keys: [mod, 'Enter'], label: 'Open the Run confirmation' },
    { keys: ['Esc'], label: 'Close the open dialog' }
  ]
}

export interface HelpSearchResults {
  quick: HelpStep[]
  scheduling: HelpCard[]
  troubleshooting: HelpEntry[]
  system: HelpCard[]
  shortcuts: ShortcutRow[]
}

const searchableCard = (card: HelpCard): string =>
  [card.title, card.body, ...(card.points ?? [])].join(' ').toLowerCase()

const searchableEntry = (entry: HelpEntry): string =>
  [entry.symptom, entry.cause, ...entry.fix].join(' ').toLowerCase()

/**
 * Case-insensitive filter over the bundled content. With no `tab`, every tab is
 * searched; `system` also covers the shortcuts table.
 */
export function searchHelp(
  query: string,
  tab?: HelpTab,
  isMac: boolean = isMacPlatform()
): HelpSearchResults {
  const scoped = (key: HelpTab | 'shortcuts'): boolean =>
    !tab || tab === key || (tab === 'system' && key === 'shortcuts')

  const q = query.trim().toLowerCase()
  const shortcuts = shortcutRows(isMac)
  if (!q) {
    return {
      quick: scoped('quick') ? QUICK_STEPS : [],
      scheduling: scoped('scheduling') ? SCHEDULING_CARDS : [],
      troubleshooting: scoped('troubleshooting') ? TROUBLESHOOTING : [],
      system: scoped('system') ? SYSTEM_CARDS : [],
      shortcuts: scoped('shortcuts') ? shortcuts : []
    }
  }

  const hit = (text: string): boolean => text.includes(q)
  return {
    quick: scoped('quick')
      ? QUICK_STEPS.filter((step) => hit(`${step.title} ${step.body}`.toLowerCase()))
      : [],
    scheduling: scoped('scheduling')
      ? SCHEDULING_CARDS.filter((card) => hit(searchableCard(card)))
      : [],
    troubleshooting: scoped('troubleshooting')
      ? TROUBLESHOOTING.filter((entry) => hit(searchableEntry(entry)))
      : [],
    system: scoped('system') ? SYSTEM_CARDS.filter((card) => hit(searchableCard(card))) : [],
    shortcuts: scoped('shortcuts')
      ? shortcuts.filter((row) => hit(`${row.keys.join(' + ')} ${row.label}`.toLowerCase()))
      : []
  }
}
