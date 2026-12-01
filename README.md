# TikTok Uploader

Upload and schedule TikTok videos from a desktop app or a scriptable CLI. One
shared TypeScript engine, your own Chrome/Edge/Brave profile, no TikTok API
keys, no proxy setup.

- **Desktop app** — accounts sidebar, drop in videos or folders, review captions,
  bulk-stagger schedules, run one account or all ready ones, and browse what is
  already on TikTok.
- **CLI (`tiktok-up`)** — the same engine for unattended cron jobs, with NDJSON
  output and deterministic exit codes.
- **Multi-account** — one isolated browser profile per account; a login in
  either interface is a login in both. Accounts can run in parallel.

**Docs:** [Website](https://tiktok-uploader.smurfiez.com) · [User Guide](docs/USER_GUIDE.md) ·
[CLI & Help](docs/HELP.md) · [Troubleshooting](#troubleshooting)

## Requirements

- Node.js 20+ for the CLI and for building from source
- macOS, Windows or Linux
- Chrome, Brave, Edge or Chromium installed (the app drives your real browser;
  no bundled Chromium download). Browsers are discovered in this order:
  `CHROME_PATH`, the browser path in Settings, Chrome, Brave, Edge, Chromium.
  Settings shows live browser detection and includes a **Browse…** binary
  picker; if none is found, the app offers **Get Chrome** and a shortcut to
  Settings.

## Install

**macOS / Windows:** download the latest `.dmg` or `Setup .exe` from
[Releases](https://github.com/smurfiez/tiktok-uploader/releases). The builds are
unsigned, so each OS warns once:

- **macOS** — first launch: right-click the app → **Open** → **Open**. If macOS
  says the app is damaged (it was quarantined by the browser), run
  `xattr -dr com.apple.quarantine "/Applications/TikTok Uploader.app"` once.
- **Windows** — SmartScreen: **More info** → **Run anyway**.

From source:

```bash
git clone https://github.com/smurfiez/tiktok-uploader.git
cd tiktok-uploader
npm install

# CLI
npm run build:cli
npm link packages/cli        # puts `tiktok-up` on PATH

# Desktop (dev)
npm run dev:desktop

# Desktop (installer for the host OS)
npm run dist:desktop         # dmg / nsis / AppImage + deb in packages/desktop/release
```

## First run

```bash
tiktok-up init     # interactive: data dir, browser, account, schedule horizon, AI label
```

Or do the same steps by hand:

```bash
tiktok-up accounts add main --label "Brand Main"
tiktok-up login --account main     # opens a real browser window; sign in there
tiktok-up auth status --account main
```

`tiktok-up init` needs an interactive terminal. It prints the scripted steps
(and where the defaults live) when stdin or stdout is not a TTY.

The login persists in the account's browser profile, so later headless runs
reuse it. The desktop app reads the same profile: after the command above it
shows the account as signed in.

### Account management

```bash
tiktok-up accounts list                    # add --json for NDJSON
tiktok-up accounts label main "Brand Main" # display label; the id stays
tiktok-up accounts remove old
```

### Migrating an existing session

```bash
tiktok-up cookies import cookies.json --account main --verify
tiktok-up cookies export /tmp/main-cookies.txt --account main
```

`cookies import` auto-detects the file: a JSON export (Cookie-Editor,
EditThisCookie, a single cookie object or `{"cookies": [...]}`), a `Cookie:`
header, a bare `sessionid` token, or a Netscape `cookies.txt`. It must contain
a `sessionid`; `--verify` then launches the browser to confirm TikTok accepts
the session (exit code `3`, or `4` when the profile is busy).

The cookies are written to `profiles/<id>/cookies.txt` and injected into the
profile on the first headless run if the profile has no session. The file is
written with `0600` permission on POSIX.

## Desktop app

On a fresh install, a 4-step **Setup Wizard** walks you through Browser &
Appearance, your first Account (with an optional linked source folder), Sign In
or Import Chrome Cookies, and Defaults. You can skip at any step and re-open it
later from **Help** or **Settings**.

The sidebar lists **All Accounts** and every account with a status dot and
counts. Press **+** (**Add Account**) to create one, or drop videos straight
onto an account to queue them there. Each account can be signed in, edited,
deleted, and given cookies from the sidebar bottom. If the open account is
signed out, an inline banner offers **Sign In** and **Import Chrome Cookies**;
clicking the workspace session chip forces an immediate re-check, bypassing the
5-minute cache.

**Account Settings** (Edit) holds the display label, group tag, colour accent,
a linked source folder (with per-account subfolder recursion), and per-account
defaults for visibility, AI label, schedule horizon and bulk-schedule values.

**All Accounts overview** shows KPI cards, group filters, session state and each
queue's next slot. **Check All Sessions** re-verifies logins; **Run All Ready**
starts every signed-in, unlocked account with pending or failed work. The number
of accounts running at once is capped in Settings (`maxConcurrentAccounts`, 1–4,
default 2); accounts waiting behind the cap show a **Queued** badge with a
**Cancel** button, while busy profiles show **Busy (sync/login)** or **Locked
by CLI**.

Per account, the workspace has three tabs:

- **Queue** — add videos (`Cmd/Ctrl+O`), add a folder (`Cmd/Ctrl+Shift+O`),
  toggle **Subfolders**, rescan the linked folder (**Scan Folder**), or drag and
  drop files/folders onto the workspace or sidebar. Missing or 0-byte files are
  caught by preflight checks. Each row takes a caption from its `<video>.txt`
  sidecar across all add paths (marked with a **TXT** pill) or the cleaned
  filename, plus schedule, visibility, and Draft / AI label / Comment / Duet /
  Stitch. Select multiple rows to use the **bulk edit bar** (visibility, flags,
  **Append Hashtags…**, **Clear Schedules**, **Copy to Accounts**, **Remove
  Selected**), reorder rows with **Up/Down**, repair expired slots in one click
  with **Fix Invalid Schedules** (shifts invalid rows to `now + 30m` on the
  5-minute grid), or open **Bulk Schedule** (`Cmd/Ctrl+B`) with start time,
  interval (`12h`, `1d`), optional jitter (`15m`) and window (`09:00-21:00`,
  including overnight windows like `22:00-02:00`). Drafts and private rows are
  skipped.
- **Completed** — finished and skipped uploads, with requeue, remove, and clear
  all.
- **TikTok Library** — syncs published, scheduled, draft and private videos from
  TikTok Studio, then filters and searches them with views, likes and comments.
  Uses **Load more** (50 items per page) and incrementally caches cover images
  locally in `profiles/<id>/covers/`. Each card opens on TikTok.

**Run** (`Cmd/Ctrl+Enter`) asks for confirmation (account, count, schedule span,
empty captions). Batches run headless unless **Show browser** is on; **Stop**
ends after the in-flight job. The Activity Log drawer (`Cmd/Ctrl+L`) records
events, and failures link straight to a screenshot. Rows that fail on auth or
captcha offer **Retry with browser visible** (signs in headed first, then
retries that row).

Quitting mid-batch is safe: every row and status is persisted in
`profiles/<accountId>/queue.json`, so **Retry Failed** resumes after a restart.

Cookies can be imported without a browser window: paste a `sessionid`, a JSON
export, a `Cookie:` header, or a Netscape `.txt`, or import a file. Imports are
verified before they replace a working session, and stored with `0600`
permissions. **Export** writes the current cookies to a file.

**Settings** (`Cmd/Ctrl+,`) holds the theme, headless default, browser path
with **Browse…** binary picker, live browser detection and stale-path warning,
**Open Data Folder**, schedule horizon (10 days, or 30 for TikTok Studio),
subfolder default, max parallel accounts (1–4), default visibility, default AI
label, and **Re-run Setup Wizard**.

**Offline Help Center** (`F1`, `Cmd/Ctrl+/`, sidebar **Help**, or native **Help**
menu) provides instant search across four tabs (**Quick Start**, **Scheduling &
Rules**, **Troubleshooting**, **Shortcuts & System Info**), plus **Copy
Diagnostics** and **Open Data Folder**.

Desktop keyboard shortcuts (`Cmd` on macOS, `Ctrl` on Windows/Linux):
`Cmd/Ctrl+0` (All Accounts), `Cmd/Ctrl+1…9` (sidebar account), `Cmd/Ctrl+,`
(Settings), `Cmd/Ctrl+/` or `F1` (Help Center), `Cmd/Ctrl+O` (Add Videos),
`Cmd/Ctrl+Shift+O` (Add Folder), `Cmd/Ctrl+B` (Bulk Schedule), `Cmd/Ctrl+L`
(Activity Log), `Cmd/Ctrl+Enter` (Run confirmation), `Esc` (close dialog).

## CLI

```bash
# what would happen
tiktok-up upload ./clips --account main \
  --start "tomorrow 18:00" --every 12h --jitter 15m --window "09:00-21:00" \
  --dry-run

# real, headless, one scheduled post every 12 hours
tiktok-up upload ./clips --account main \
  --start "tomorrow 18:00" --every 12h --jitter 15m --window "09:00-21:00"

# one video, posted now, browser visible
tiktok-up upload ./clip.mp4 --account main --headed

# a draft (drafts cannot be scheduled)
tiktok-up upload ./clip.mp4 --account main --draft --ai-label

# machine-readable, for cron
tiktok-up upload ./clips --account main --start "2026-12-01 18:00" --every 1d --json
```

`upload` takes files and/or directories (directories are scanned for supported
videos; `-r` / `--recursive` includes subfolders) and accepts
`--visibility everyone|friends|private`, `--ai-label` / `--no-ai-label`,
`--max-schedule-days <days>`, `--no-filename-caption`, `--headed`, `--dry-run`
and `--json`. `--start` and `--every` must be used together.

Captions come from a sidecar file (`clip.txt` next to `clip.mp4`), or from the
filename without its render prefix. `--no-filename-caption` keeps the caption
empty when there is no sidecar.

`tiktok-up <command> --help` lists the same flags; the root `--help` ends with
copy-pasteable examples.

### Queue recovery

```bash
tiktok-up queue status --account main
tiktok-up queue retry-failed --account main --headed
tiktok-up queue clear --account main --completed-only
```

### Diagnostics

```bash
tiktok-up doctor --account main
```

Checks the data directory, that the browser launches, that the session is valid,
and that the upload page's root selector still exists. Run this first when a
TikTok DOM change breaks uploads.

### Cron

```cron
30 3 * * * tiktok-up upload /srv/tiktok/inbox --account main --start "tomorrow 18:00" --every 1d --json >> /var/log/tiktok.jsonl 2>> /var/log/tiktok.err
```

### Exit codes

| Code | Meaning |
|---|---|
| 0 | All jobs succeeded (or dry run passed) |
| 1 | Unexpected runtime error |
| 2 | Invalid arguments, missing files, schedule or caption validation |
| 3 | Not signed in, session expired, or a captcha challenge |
| 4 | Account locked by another process (CLI vs desktop) |
| 5 | Partial failure (some succeeded, some failed) |
| 6 | All jobs failed |

## Scheduling rules

- Slots sit on a 5-minute grid and must be at least 20 minutes ahead.
- The horizon is `maxScheduleDays`: 10 by default, 30 for TikTok Studio.
- Drafts and private (`Only me`) uploads cannot be scheduled.
- Jitter is a random offset per slot; a window restricts posting to those hours.

## Where data lives

```
<dataDir>/                      # TIKTOK_UPLOADER_HOME overrides
  settings.json
  accounts.json
  profiles/<accountId>/
    browser-profile/            # persistent Playwright profile
    cookies.txt                 # optional Netscape fallback (0600)
    queue.json                  # persisted rows and statuses
    library.json                # latest TikTok Studio sync
    covers/                     # locally cached TikTok Library posters
    account.lock                # PID lockfile (0600, reclaimed when stale)
    failures/                   # full-page failure screenshots (newest 30)
```

- macOS `~/Library/Application Support/tiktok-uploader`
- Windows `%APPDATA%\tiktok-uploader`
- Linux `$XDG_CONFIG_HOME/tiktok-uploader` (or `~/.config/tiktok-uploader`)

Two processes cannot drive the same browser profile. If cron and the desktop app
target the same account, the second one exits with code `4` (or shows **Locked
by CLI** / **Busy (sync/login)**) instead of corrupting the profile. Different
accounts run in parallel.

## Troubleshooting

See [docs/HELP.md](docs/HELP.md) or press `F1` (`Cmd/Ctrl+/`) in the desktop app
for the offline Help Center with search and **Copy Diagnostics**.

| Symptom | Fix |
|---|---|
| "Could not start a Chromium browser" | Install Chrome/Brave/Edge/Chromium, use **Settings → Browse…**, or set `CHROME_PATH` |
| Exit code 3 / "Captcha challenge detected" | Click **Retry with browser visible**, run `tiktok-up login --account <id>`, or retry with `--headed` |
| Exit code 4 / Locked by CLI / Busy (sync/login) | Another run or sync/login owns the profile; wait or stop it |
| Upload fails at a selector | Run `tiktok-up doctor`; TikTok changed its DOM — fix `packages/core/src/selectors.ts` |
| Scheduled slot rejected | Must be 5-minute aligned, 20+ minutes ahead, within the horizon; click **Fix Invalid Schedules** in the app |

## Development

```bash
npm test                                          # Vitest, no browser or network
npx vitest run packages/core/tests/schedule.test.ts  # a single file
npm run typecheck                                 # core, cli, desktop
npm run build:cli                                 # build core first, then the bin
```

Layout and invariants are in `AGENTS.md`; the full spec is `docs/PLAN.md`.

## Built with

Standing on other people's work; thank you all.

- [playwright-core](https://playwright.dev) (Microsoft, Apache-2.0) — drives your
  installed browser; no bundled Chromium.
- [commander](https://github.com/tj/commander.js) (MIT) — the `tiktok-up` CLI.
- [Electron](https://www.electronjs.org) (MIT), [electron-vite](https://electron-vite.org)
  and [electron-builder](https://www.electron.build) (MIT) — the desktop app and installers.
- [React](https://react.dev) (MIT) and [Vite](https://vite.dev) (MIT) — the renderer UI.
- [TypeScript](https://www.typescriptlang.org) (Apache-2.0) and [Vitest](https://vitest.dev)
  (MIT) — compiler and tests.

## Credits & License

MIT. A TypeScript fork of
[wkaisertexas/tiktok-uploader](https://github.com/wkaisertexas/tiktok-uploader),
whose Python implementation this project's design and TikTok selectors descend
from.
