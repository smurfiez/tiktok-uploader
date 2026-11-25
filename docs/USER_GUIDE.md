# TikTok Uploader — User Guide

A complete walkthrough, from a fresh install to unattended uploads. Read the
first three sections once; after that, use this as a reference.

Fast answers live in [HELP.md](HELP.md) (shortcuts, troubleshooting, FAQ).

---

## Contents

1. [Overview & requirements](#1-overview--requirements)
2. [Installation & first launch](#2-installation--first-launch)
3. [First-time setup](#3-first-time-setup)
4. [Managing accounts & signing in](#4-managing-accounts--signing-in)
5. [Building & editing your upload queue](#5-building--editing-your-upload-queue)
6. [Scheduling & bulk staggering](#6-scheduling--bulk-staggering)
7. [Running uploads & multi-account overview](#7-running-uploads--multi-account-overview)
8. [TikTok Library](#8-tiktok-library)
9. [CLI & unattended automation](#9-cli--unattended-automation)
10. [Data directory, privacy & backups](#10-data-directory-privacy--backups)

---

## 1. Overview & requirements

TikTok Uploader drives **your own installed browser** to upload and schedule
videos on TikTok. There is a desktop app and a command-line tool, both built on
the same engine.

| | Desktop app | CLI (`tiktok-up`) |
|---|---|---|
| Best for | Reviewing captions, dragging in folders, watching progress | Cron jobs, scripts, servers |
| Accounts | Shared | Shared — the same profile directory |
| Data | Same data directory | Same data directory |
| Output | Visual queue, log drawer | Text, or NDJSON with `--json` |

A login in one is a login in the other: both open the same persistent browser
profile per account. You never copy a session between them.

**Requirements**

- macOS, Windows or Linux (64-bit).
- Chrome, Brave or Edge installed. No bundled Chromium is downloaded; the app
  launches your real browser binary, so the fingerprint matches what you use
  every day.
- Node.js 20+ — only for the CLI or for building from source.
- A TikTok account you can sign in to. No TikTok API key, developer app or
  proxy is involved.

**Which browser it uses.** Discovery is automatic and ordered:

1. `CHROME_PATH` environment variable, if set.
2. The **Browser path** in Settings.
3. Google Chrome.
4. Brave.
5. Microsoft Edge.
6. Chromium (last resort).

Chrome wins even when Brave is also installed, so installing Brave never
silently changes which browser the app drives. If none is found when a run
starts, the app shows a **No browser found** dialog with **Choose browser…**
(opens Settings) and **Get Chrome**.

**One account = one browser profile.** Each account has its own cookies,
local storage and queue under `profiles/<accountId>/`. This is why two accounts
can run at once, and why two processes must never share one account (see
[§9](#9-cli--unattended-automation)).

---

## 2. Installation & first launch

### macOS

1. Download the `.dmg` from
   [Releases](https://github.com/smurfiez/tiktok-uploader/releases) and drag
   **TikTok Uploader** into **Applications**.
2. The build is not signed with a paid Apple certificate, so the first launch is
   blocked. In Finder, **right-click the app → Open → Open**. (Double-clicking
   only offers *Move to Trash*.)
3. If macOS says the app **"is damaged and can't be opened"**, the download was
   quarantined. Clear the flag once:

   ```bash
   xattr -dr com.apple.quarantine "/Applications/TikTok Uploader.app"
   ```

   Then launch normally. Nothing is actually damaged.

### Windows

1. Download and run the `Setup … .exe` (NSIS installer).
2. SmartScreen may show *"Windows protected your PC"*. Click **More info →
   Run anyway**. The installer is unsigned, so this warning is expected once.

### Linux

Published releases currently ship macOS and Windows builds only. The repo can
build Linux installers with electron-builder (`npm run dist:desktop` on Linux),
which writes an **AppImage** and a **.deb** to `packages/desktop/release`.

```bash
# AppImage: make it executable, then run it (name varies)
chmod +x ./*.AppImage
./*.AppImage

# Debian / Ubuntu
sudo apt install ./<built>.deb
```

AppImage needs FUSE; if it refuses to start, install `libfuse2` or run with
`--appimage-extract-and-run`.

### CLI from source

```bash
git clone https://github.com/smurfiez/tiktok-uploader.git
cd tiktok-uploader
npm install

npm run build:cli        # compiles core first, then the CLI
npm link packages/cli    # puts `tiktok-up` on your PATH
tiktok-up --version
```

`npm run build:cli` order matters — the CLI loads `@tiktok-uploader/core` from
its compiled `dist/`. For the desktop app during development use
`npm run dev:desktop`; `npm run dist:desktop` builds an installer for the host
OS into `packages/desktop/release`.

### First launch

The app opens with an empty workspace. On a completely fresh install the
**Setup Wizard** starts automatically (next section). The CLI stays quiet until
you run a command; `tiktok-up init` walks you through the same setup.

---

## 3. First-time setup

### Desktop: the 4-step Setup Wizard

The wizard opens automatically when there are no accounts and it has not been
completed or skipped before. It is skippable at any step, and you can re-open it
later from **Help → Setup Wizard** or **Settings → Re-run Setup Wizard**.

| Step | What you do |
|---|---|
| **1. Browser** | The wizard shows the browser it detected (**Detected: Chrome**) and its path. If nothing is found, use **Get Chrome**, **Browse…** to pick a binary, or **Re-check** after installing one; a failed check offers **Re-check** too. Pick System / Light / Dark under **Appearance**. |
| **2. Account** | Name the account (for example `Brand Main`). Optionally pick a **Color accent (optional)** and a **Linked source folder (optional)** — the folder the app will scan for new videos. |
| **3. Sign In** | Two cards: **Sign In with Browser** (badged *Recommended* — a real TikTok window opens; finish there, including QR, 2FA or a captcha) or **Import Chrome Cookies** → **Import Cookies** (paste a `sessionid`, JSON, or Netscape `.txt`). **Skip for now** moves on so you can stage videos first. |
| **4. Defaults** | **Schedule horizon** (`10 days — Standard` or `30 days — TikTok Studio`), **Default visibility**, **Default AI-generated label**, and **Upload mode** (the *Headless in background* toggle; off means show the browser while uploading). Finish with **Add First Videos**, **Add Folder**, or **Go to Workspace**. |

Closing the wizard with `Esc`, **×** or **Skip setup** counts as done — it will
not nag on every launch, and a toast points you at **Settings → Re-run Setup
Wizard**. Re-running it edits the current account instead of creating a second
one. Existing users upgrading from an older version never see it automatically.

### CLI: `tiktok-up init`

`init` asks the same questions in the terminal. It needs a real TTY.

```bash
tiktok-up init
```

It prints:

- the data directory and whether it is writable,
- the browser it detected (or how to set `CHROME_PATH`),
- prompts for an account id (defaulting to `settings.defaultAccount`, initially
  `main`) and a label `[Main]`,
- prompts for the horizon `10` or `30` and AI label `y`/`n`,
- offers to sign in now (`Y/n`),
- finishes with a ready-to-run example.

In a non-interactive shell (cron, CI, piped output) it prints the equivalent
commands and exits with code `2`:

```bash
tiktok-up accounts add main
tiktok-up login --account main
tiktok-up upload ./clips --dry-run
```

### In-app Help Center

The same key answers are inside the app, offline:

- **Help** at the bottom of the sidebar, `F1`, or `Cmd/Ctrl+/`.
- Native menu: **Help → Quick Help & Shortcuts** (`F1`), **Setup Wizard**,
  **Settings…**, **Open Data Folder**, **User Guide (GitHub)**.

The dialog has a search box and four tabs: **Quick Start**, **Scheduling &
Rules**, **Troubleshooting**, and **Shortcuts & System Info**. Search filters
every tab at once, so typing `captcha`, `jitter` or `locked` jumps straight to
the matching card.

**Shortcuts & System Info** also shows the app version, OS, detected browser and
data directory, with **Open Folder**, **Copy Path**, **Copy Diagnostics** (all
of the above as text, for a bug report) and **User Guide on GitHub**. Cards in
**Troubleshooting** carry an action button where one helps — **Open Settings**,
**Open Data Folder**, or **Run Setup Wizard**. Small **?** buttons next to the
schedule and account fields open the matching tab directly.

---

## 4. Managing accounts & signing in

### Adding, labeling, grouping, coloring, deleting

**Desktop.** Click **+** next to **ACCOUNTS** in the sidebar, type a name, and
press **Add account**. The app creates an internal id from the name (`Brand
Main` → `brand-main`); the id names the profile folder and never changes when
you rename the account later.

**CLI.**

```bash
tiktok-up accounts add main --label "Brand Main"
tiktok-up accounts list
tiktok-up accounts label main "Brand Main EU"
tiktok-up accounts remove old-account
```

`accounts add` takes the **id** (letters, digits, dot, dash, underscore; max 64
characters). `accounts label` changes only the display name.

**Edit** (sidebar, or **Edit** in the All Accounts table) opens **Account
Settings**:

- **Account name** — the display label.
- **Group / tag** — free text such as `Clients` or `Personal`. Groups become
  filter pills on the All Accounts overview.
- **Color accent** — one of six colors shown next to the account in the
  sidebar.
- **Linked source folder** — see below.
- **Include subfolders** — Inherit / Yes / No.
- **Per-account defaults** — default visibility, default AI label, schedule
  horizon (Inherit / 10 days / 30 days), and default bulk values (`12h`, `15m`,
  `09:00-21:00`).

**Delete** removes the account, its browser profile, cookies and queue from
this computer. It cannot be undone, and the app asks first.

### Method A — Sign In (recommended)

Select the account and click **Sign In** (sidebar, or the signed-out banner under
the workspace tabs).

A visible browser window opens on TikTok's login page. Sign in however you
normally do — password, QR from your phone, 2FA. The app polls for the session
cookie and closes the window once you are in, then the account chip turns
green. You have up to 10 minutes. Closing the window early cancels the login.

The same thing from the CLI:

```bash
tiktok-up login --account main
```

### Method B — Import Chrome cookies

Use this when a browser window is inconvenient, or to copy a session you already
have. Open the account's **Cookies** button (or **Import Chrome Cookies**).

Two tabs:

**Chrome DevTools** — fastest, no extension.

1. Open `tiktok.com` in Chrome and make sure you are signed in.
2. Open DevTools: `Cmd` + `Option` + `I` on macOS, `F12` on Windows/Linux.
3. Go to **Application → Cookies → https://www.tiktok.com**.
4. Copy the **Value** of the cookie named `sessionid`.
5. Paste it into the box and click **Import & Verify**.

**Chrome Extension** — Cookie-Editor or *Get cookies.txt LOCALLY*.

1. While signed in to `tiktok.com`, open the extension.
2. Export as **JSON** (Cookie-Editor) or **Netscape `.txt`**.
3. Paste the export, or click **Import from File (.txt / .json)**.

The box auto-detects the format and shows a badge (`JSON cookies`, `Netscape
cookies.txt`, `Cookie header`, `sessionid token`). The app **verifies** the
cookies against TikTok before replacing a working session; if they are rejected,
your previous session is kept and you get an error explaining what to check.

**Export** writes the account's current cookies to a Netscape file you can back
up or carry to another machine.

CLI equivalents — `cookies import` accepts the same formats (JSON export, a
`Cookie:` header, a bare `sessionid`, or a Netscape `.txt`) and rejects a file
that has no `sessionid`. Add `--verify` to launch the browser and confirm TikTok
accepts the session; it exits `3` when the session is rejected, or `4` when the
account profile is busy:

```bash
tiktok-up cookies import cookies.json --account main --verify
tiktok-up cookies import sessionid.txt --account main
tiktok-up cookies export /tmp/main-cookies.txt --account main
```

### When the session drops

If the open account is signed out, a dismissible banner appears below the
workspace tabs: *"This account isn't signed in to TikTok yet."* with **Sign In**
and **Import Chrome Cookies**.

The account chip in the workspace header (*Signed in* / *Not signed in*) is also
a button — click it to **re-check the session** right away. The app otherwise
reuses a check made in the last five minutes, so this is the way to confirm a
login you just completed elsewhere.

### Linked source folders

A linked folder turns "find the new videos" into one click.

1. **Edit** the account → **Linked source folder** → **Browse**.
2. Choose the folder your editor or recorder drops files into.
3. Decide whether **Include subfolders** applies.
4. In the Queue tab, click **Scan Folder** — new videos are added, ones already
   in the queue are skipped.

The **Subfolders** pill in the queue toolbar toggles the same setting for the
current account; if the account has no explicit value it edits the global
default.

### Global Settings

Sidebar **Settings** (or `Cmd/Ctrl+,`, or **Help → Settings…**) holds defaults
that apply to every account. Some can be overridden per account in **Account
Settings**.

- **Appearance** — System / Light / Dark.
- **Run headless** — the default upload mode.
- **Browser path** — empty means auto-detect. **Browse…** picks a binary and the
  line underneath reports **Detected: Chrome**, or **No browser detected**. A
  path that cannot be launched also shows **Configured browser not found:
  <path>**.
- **Data folder** — **Open Data Folder** opens the data directory
  (`settings.json`, `accounts.json`, and the `profiles/` tree with each queue,
  screenshots and cached covers) in Finder/Explorer.
- **Schedule horizon**, **Include subfolders by default**, **Max parallel
  accounts** (1–4), **Default visibility**, **Default AI label**.
- **Setup** — **Re-run Setup Wizard**.

---

## 5. Building & editing your upload queue

### Getting videos in

| Action | Result |
|---|---|
| Drop files or a folder anywhere on the window | Added to the current account's queue |
| Drop onto an account in the sidebar | Added to *that* account's queue, even if it isn't open |
| **Add Videos** | File picker, multi-select |
| **Add Folder** | Folder picker; respects the **Subfolders** toggle |
| **Scan Folder** | Re-reads the linked source folder and adds only new files |

Duplicates are filtered by absolute path, so dropping the same folder twice is
safe. Supported extensions: `mp4`, `mov`, `avi`, `wmv`, `flv`, `webm`, `mkv`,
`m4v`, `3gp`, `3g2`, `gif`. Empty files and unreadable paths are ignored.

### How captions are chosen

1. If a **`<video>.txt` sidecar** exists next to the video, its trimmed contents
   become the caption. `clip.mp4` + `clip.txt` → caption from `clip.txt`.
2. Otherwise the **filename** is used, cleaned up: TikTok's render prefix
   (`26-11-01_abcdefghijk_`) is stripped and underscores become spaces.
   `26-11-01_abcdefghijk_my_dance.mp4` → `my dance`.

Rows whose caption came from a sidecar show a small **TXT** pill in the caption
meta line, so you can trust that the file was picked up. Edit any caption
inline; the pill reflects where it started, not a lock.

CLI users who prefer empty captions when there is no sidecar can pass
`--no-filename-caption`.

**Length.** The feed preview truncates around **150 characters** — the counter
switches to an amber *Over preview limit* badge. TikTok's hard cap is **2,200**;
above that the row shows *Over hard limit* and the Run button refuses to start
until you shorten it.

**Hashtags and mentions.** Type `#fyp` or `@brand` straight into the caption.
They are inserted as you type and become links on TikTok's side. The app does
not rewrite them.

### Per-row settings

Each row has:

- **Visibility** — Everyone, Friends, or Private (*Only me*).
- **Draft** — save to TikTok drafts instead of publishing.
- **AI** — mark the video as AI-generated (default from Settings/account).
- **Comment**, **Duet**, **Stitch** — allow or block those interactions.
- **Schedule** — date and time, or empty to post immediately.

Draft and Private rows cannot be scheduled: choosing either clears the schedule
and disables the picker. Private is *Only me* visibility, not "post later".

### Multi-select, bulk edit, reordering

- The checkbox column selects rows; the header checkbox selects all (and shows
  an indeterminate state for a partial selection).
- With one or more rows selected, a compact bar appears above the table:
  **Visibility**, flag toggles (**AI**, **Draft**, **Comment**, **Duet**,
  **Stitch**), **Append Hashtags…** (adds `#fyp #brand` once, skipping tags
  already present, never past 2,200 characters), **Clear Schedules**,
  **Copy to Accounts**, and **Remove Selected**.
- Use the up/down controls on a row to change upload order before running
  **Bulk Schedule** — slots are assigned top to bottom.

**Copy to Accounts** (the copy icon on a row, or the bulk action) sends a copy
of the row to other accounts, with an option to keep its schedule. Accounts that
already have that video queued are skipped.

---

## 6. Scheduling & bulk staggering

### What "scheduling" actually means here

The app uploads each video **now** and sets TikTok's own publish time during
that upload. It does not leave work for later on your computer.

So:

- A run must happen **before** the earliest slot. The app requires at least
  **20 minutes** of lead time.
- Once TikTok has the video and the time, TikTok publishes it even if your
  computer is off.
- If you stop a run early, the remaining rows are marked **Skipped** and nothing
  was scheduled for them.

### TikTok's rules (enforced by the app before it starts)

| Rule | Value |
|---|---|
| Time grid | Slots are rounded up to the next **5-minute** mark |
| Lead time | At least **20 minutes** from now |
| Horizon | **10 days** by default; **30 days** for TikTok Studio accounts |
| Drafts | Cannot be scheduled |
| Private (*Only me*) | Cannot be scheduled |

A row that breaks a rule shows a badge: *Must be at least 20 min ahead*,
*Exceeds 10-day limit*, or *Will round to 5-min mark*.

### Bulk Schedule

Open **Bulk Schedule** from the queue toolbar (or `Cmd/Ctrl+B` when there are
schedulable rows). It has four fields and a live preview:

| Field | Format | Example | Meaning |
|---|---|---|---|
| **Start** | date + time picker | tomorrow 18:00 | First slot |
| **Every** | `<number><s\|m\|h\|d>` | `12h`, `1d`, `90m` | Spacing between slots |
| **Jitter** | same duration format | `15m` | Random ± offset per slot |
| **Quiet window** | `hh:mm-hh:mm` | `09:00-21:00` | Allowed posting hours |

Presets for **6h**, **12h**, **1d**, **2d** fill the interval. The minimum
interval is **5m**, so every slot can land on the grid. Draft and Private rows
are skipped, and any schedule on them is cleared.

Concrete examples:

```text
start 18:00, every 12h, jitter 15m, window 09:00-21:00
  → 18:00 (±15m), then ~09:00 next day, then ~18:00, ...

start 2026-12-01 10:00, every 2d, no window
  → 1 Dec 10:00, 3 Dec 10:00, 5 Dec 10:00, ...

start 22:30, every 30m, window 22:00-02:00   (wraps midnight)
  → 22:30, 23:00, 23:30, 00:00, 00:30, ...
```

**Jitter** picks a random offset up to ± the value, then rounds up to the next
5-minute mark. It can move a slot slightly *before* `start`, which is why the
first slot should not be too close to the 20-minute minimum.

**Window** moves any slot that lands outside the allowed hours to the next
opening: a slot before the window moves to the window's start the same day; a
slot after it moves to the start the next day. Overnight windows such as
`22:00-02:00` wrap correctly.

Applying writes the previewed timestamps into the rows. You can still edit any
row's date/time afterwards.

### Fixing expired schedules

A queue that sat overnight can contain slots that are now too close — or in the
past. The app flags them with the red *Must be at least 20 min ahead* badge and
shows a warning bar above the queue and in the Run confirmation.

Click **Fix Invalid Schedules**. Starting at **now + 30 minutes**, rounded to
the 5-minute grid, each invalid pending/failed row gets a fresh slot one interval
apart (the account's default `every`, or `12h`). Rows with a valid schedule are
left untouched, and finished rows are never moved. If the horizon is too short
to fit them all, the rest keep their warning badge and a toast tells you. You
can also fix rows by hand: clear the schedule to post now, or pick a new time.

---

## 7. Running uploads & multi-account overview

### Starting a run

1. Set **Show browser** if you want to watch. Off means headless (the default).
2. Click **Run (n)**.
3. The **Start upload queue** dialog summarises the batch: account, number of
   jobs, schedule span, visibility mix, empty captions, and mode. Warnings list
   empty captions, invalid schedules, or a signed-out account. A caption over
   2,200 characters blocks the run.
4. Confirm with **Run n job(s)**.

While the queue runs you get a progress bar, live status per row
(Pending → Running → Done / Failed / Skipped), toasts, and log lines.

**Stop** asks the engine to stop. The button shows **Stopping…** and the
in-flight video finishes before the batch ends; remaining pending rows become
**Skipped**. The account stays marked busy until the browser releases its lock.

### When something fails

- The row shows the error text.
- A **full-page screenshot** of the failed state is saved to
  `profiles/<accountId>/failures/`, and the row links to it (click to reveal in
  Finder/Explorer). Only the 30 most recent screenshots are kept.
- **Retry Failed** resets failed rows to Pending and re-opens the Run dialog.
  A row that failed on a captcha, login redirect or expired session shows
  **Retry with browser visible**: it opens the sign-in window first, then
  retries that row.
- A run that lost the browser relaunches once automatically.

Failures caused by a signed-out session raise a toast and stop the batch;
nothing else in the queue is attempted until you sign in again.

### Completed tab

Finished and skipped rows move to **Completed**. From there you can:

- **Re-queue** a row (back to Queue as Pending, keeping its caption/settings),
- **Remove** one row,
- **Clear All Completed** (only affects finished/skipped rows).

### All Accounts overview

`Cmd/Ctrl+0`, or **All Accounts** at the top of the sidebar.

- **KPI cards** — Accounts (and how many are signed in), Pending Videos
  (pending + failed), Currently Running, Needs Attention (failed or signed out).
- **Group pills** — filter the table by the group tags set in Account Settings.
- **Table** — session state with "checked 3m ago", queue pills (pending /
  scheduled / failed / done), next slot, and per-account **Open**, **Run**,
  **Stop**, **Cookies**, **Edit**.
- **Check All Sessions** — re-verifies every unlocked account in sequence.
- **Run All Ready** — starts every signed-in, unlocked account that has pending
  or failed work. A confirmation shows how many accounts and videos.
- **Cancel** on a **Queued** account removes it from the waiting line before it
  starts.

**Parallelism.** At most `maxConcurrentAccounts` queues run at once (Settings,
default **2**, choices 1–4). Accounts beyond the cap are **Queued** and start
automatically as slots free up. Stop a running account and the next queued one
drains in. Different accounts are safe in parallel because each has its own
browser profile; the same account is never opened twice.

---

## 8. TikTok Library

The **TikTok Library** tab reads what is already on the selected account.

1. Select an account and open the tab.
2. Click **Sync Videos** (or **Sync My TikTok Videos** the first time).
3. The app opens TikTok Studio, prefers its item-list JSON response, and falls
   back to reading the page. Published, scheduled, draft and private posts come
   back with caption, date, duration, views, likes and comments.

- **Filter pills** — All / Published / Scheduled / Private / Draft, each with a
  count.
- **Search** — filters by caption text.
- **Load more** — appears when more items exist; each click asks for another 50.
- **Open on TikTok** — opens the post; **Open Studio** opens TikTok Studio.
- **Posters** are downloaded once during sync and cached locally in
  `profiles/<accountId>/covers/`. TikTok's CDN rejects requests without the
  browser session, so they are served to the app from disk on later visits; a
  repeat sync skips covers it already has.

The last sync is stored in `library.json`, so the tab opens instantly with the
previous results and a "Synced 4h ago" note. Syncing needs a signed-in account
and the profile lock (it will not run while an upload owns the account).

---

## 9. CLI & unattended automation

### Command reference

```bash
tiktok-up --help
tiktok-up <command> --help
```

The root help ends with copy-pasteable examples (`init`, `login`,
`upload --dry-run`, a scheduled upload, `cookies import --verify`, `doctor`),
and `login`, `upload`, `cookies`, `queue` and `doctor` each add their own.

| Command | What it does |
|---|---|
| `accounts list [--json]` | List accounts (`id<TAB>label`) |
| `accounts add <id> [--label <label>]` | Create an account profile |
| `accounts label <id> <label>` | Rename the display label; the id stays |
| `accounts remove <id>` | Delete the account and its profile |
| `login [--account <id>]` | Open a headed browser and wait for a real sign-in |
| `auth status [--account <id>] [--json]` | Check the session; exit `3` when signed out |
| `cookies import <file> [--account <id>] [--verify]` | Load cookies in any supported format (JSON, `Cookie:` header, `sessionid`, Netscape) and optionally verify |
| `cookies export <file> [--account <id>]` | Write the account's cookies out |
| `upload <paths...> [options]` | Upload files and/or directories |
| `queue status [--account <id>] [--json]` | Show the persisted queue |
| `queue retry-failed [--account <id>] [--headed]` | Reset failures and run |
| `queue clear [--account <id>] [--completed-only]` | Delete the queue (or its finished rows) |
| `doctor [--account <id>]` | Check data dir, browser, session, upload selectors |
| `init` | Interactive first-run setup (TTY only) |

Every command that touches an account accepts `--account <id>`; otherwise it
uses `settings.defaultAccount` (initially `main`).

### `upload` options

| Option | Meaning |
|---|---|
| `--account <id>` | Target account |
| `--start <when>` | First slot: ISO, `2026-12-01 18:00`, `today 18:00`, `tomorrow 18:00` |
| `--every <duration>` | Spacing: `30m`, `12h`, `1d` — must be used with `--start` |
| `--jitter <duration>` | Random ± offset per slot |
| `--window <hh:mm-hh:mm>` | Allowed hours, may wrap midnight |
| `--visibility <level>` | `everyone`, `friends`, `private` (default from Settings) |
| `--draft` | Save as a draft; cannot be combined with scheduling |
| `--ai-label` / `--no-ai-label` | Force the AI-generated marker |
| `--no-filename-caption` | Empty caption when there is no `.txt` sidecar |
| `--headed` | Show the browser window |
| `--dry-run` | Print the resolved plan; no browser, nothing uploaded |
| `--json` | NDJSON on stdout |
| `--max-schedule-days <n>` | Horizon override, 1–30 (default from settings) |
| `-r`, `--recursive` | Include videos in subfolders |

Directories are scanned for supported videos. Without `--start`/`--every`,
videos post immediately. `--start` without `--every` (or the reverse) is an
error.

Always start with a dry run:

```bash
tiktok-up upload ./clips --account main \
  --start "tomorrow 18:00" --every 12h --jitter 15m --window "09:00-21:00" \
  --dry-run
```

```text
Plan for "main": 6 video(s)
  /Users/me/clips/a.mp4 -> 2026-11-27T18:00:00.000Z (everyone)
  /Users/me/clips/b.mp4 -> 2026-11-28T09:00:00.000Z (everyone)
  ...
```

Times print as UTC ISO strings; the desktop app shows them in your local
timezone. Then drop `--dry-run`.

### `--json` output

With `--json`, stdout carries **one JSON object per line** (NDJSON) and human
progress goes to stderr, so a cron job can log the two separately. Every line
has a `ts` timestamp.

| `event` | Fields |
|---|---|
| `plan` | `account`, `total`, `visibility`, `draft`, `jobs[{file,schedule,visibility,draft}]` |
| `batch_start` | `account`, `total`, `headless` |
| `job_stage` | `jobId`, `file`, `stage` |
| `job_status` | `jobId`, `file`, `status` |
| `job_done` | `jobId`, `file`, `status`, `scheduledAt` |
| `job_failed` | `jobId`, `file`, `status`, `error`, `screenshot` |
| `auth_required` | `message` |
| `batch_done` | `done`, `failed`, `skipped` |
| `queue` | `account`, `total`, `jobs` |
| `accounts` | `accounts` |
| `auth_status` | `account`, `signedIn`, `message` |
| `doctor` | `check`, `ok`, `message` |
| `doctor_done` | `ok`, `failed` |

### Exit codes

Exit codes are the contract for scripts. They never change.

| Code | Name | When |
|---|---|---|
| `0` | Success | Everything succeeded, or a dry run / queue status / help printed fine |
| `1` | Unexpected | Runtime error (doctor checks failed, queue crashed, unreadable state) |
| `2` | Usage | Bad arguments, missing file, unsupported video, invalid schedule/caption, `init` without a TTY |
| `3` | Auth | Not signed in, session expired, captcha challenge |
| `4` | Lock busy | Another process owns the account's browser profile |
| `5` | Partial | Some jobs succeeded and some failed |
| `6` | All failed | Jobs ran, none succeeded |

```bash
if tiktok-up upload ./inbox --account main --json >> upload.jsonl; then
  echo "ok"
else
  status=$?
  case $status in
    3) echo "sign in again: tiktok-up login --account main" ;;
    4) echo "another run is using the profile; try later" ;;
    5|6) echo "some uploads failed; check upload.jsonl" ;;
  esac
fi
```

### Cron (macOS / Linux)

```cron
# every day at 03:30: post the inbox folder, one video a day at 18:00
30 3 * * * /usr/local/bin/tiktok-up upload /srv/tiktok/inbox --account main \
  --start "today 18:00" --every 1d --json \
  >> /var/log/tiktok.jsonl 2>> /var/log/tiktok.err
```

Cron runs with a minimal environment. Use the absolute path to `tiktok-up`
(`which tiktok-up`) and, if your browser lives in a non-standard place, set
`CHROME_PATH` in the crontab:

```cron
CHROME_PATH=/usr/bin/google-chrome
```

Each run builds the queue from the paths you pass, so pointing cron at the same
folder every day re-uploads the same videos (`done` rows are only skipped within
that run). Move processed files out afterwards, or use a dated inbox:

```cron
30 3 * * * /usr/local/bin/tiktok-up upload "/srv/tiktok/inbox/$(date +\%F)" --account main \
  --start "today 18:00" --every 1d --json >> /var/log/tiktok.jsonl 2>> /var/log/tiktok.err
```

(Inside crontab, escape `%` as `\%`.)

### launchd (macOS, runs after login and on a schedule)

`~/Library/LaunchAgents/com.smurf.tiktok-uploader.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.smurf.tiktok-uploader</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/local/bin/tiktok-up</string>
    <string>upload</string>
    <string>/Users/me/Movies/tiktok-inbox</string>
    <string>--account</string>
    <string>main</string>
    <string>--start</string>
    <string>today 18:00</string>
    <string>--every</string>
    <string>1d</string>
    <string>--json</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/usr/local/bin:/usr/bin:/bin</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>30</integer>
  </dict>
  <key>StandardOutPath</key>
  <string>/Users/me/Library/Logs/tiktok-uploader.jsonl</string>
  <key>StandardErrorPath</key>
  <string>/Users/me/Library/Logs/tiktok-uploader.err</string>
</dict>
</plist>
```

```bash
launchctl load ~/Library/LaunchAgents/com.smurf.tiktok-uploader.plist
launchctl start com.smurf.tiktok-uploader   # run once now to test
```

`~` is not expanded inside plists; use absolute paths.

### Task Scheduler (Windows)

Create `C:\tiktok\upload.cmd`:

```bat
@echo off
"%APPDATA%\npm\tiktok-up.cmd" upload "D:\inbox" ^
  --account main --start "today 18:00" --every 1d --json >> "C:\tiktok\upload.jsonl" 2>&1
```

`where tiktok-up` shows the shim's real path if yours differs. Then register the
task (Task Scheduler needs an absolute program path):

```bat
schtasks /Create /TN "TikTok Uploader" /SC DAILY /ST 03:30 ^
  /TR "C:\tiktok\upload.cmd" /F
schtasks /Run /TN "TikTok Uploader"
```

Or paste the same command into **Task Scheduler → Create Basic Task → Start a
program**.

### Concurrency and `account.lock`

Each account has a PID lockfile: `profiles/<accountId>/account.lock`.

- A second process targeting the same account exits with code **4** (or shows
  **Locked by CLI** / **Busy (sync/login)** in the app) instead of corrupting the
  profile.
- A lock left by a crashed process is **reclaimed automatically**: the app
  checks whether the recorded PID is alive, and removes the file if not.
- Only the owner removes its own lock. Deleting a live lock is never necessary —
  and doing it while a run is active is the one way to open a profile twice.
- Different accounts have different locks and can run in parallel.

If you see code `4` while nothing is running, the PID was reused by an unrelated
process; stop that process or delete `account.lock` while no batch is running.

---

## 10. Data directory, privacy & backups

### Where files live

One data directory is shared by the desktop app and the CLI.

| OS | Path |
|---|---|
| macOS | `~/Library/Application Support/tiktok-uploader` |
| Windows | `%APPDATA%\tiktok-uploader` |
| Linux | `$XDG_CONFIG_HOME/tiktok-uploader`, else `~/.config/tiktok-uploader` |

Override it with `TIKTOK_UPLOADER_HOME` — useful for testing with a clean
profile or for keeping work and personal accounts apart:

```bash
TIKTOK_UPLOADER_HOME=/tmp/tt-test tiktok-up accounts list
TIKTOK_UPLOADER_HOME=/tmp/tt-test npm run dev:desktop
```

The path is read on every call, so both interfaces see the override.

### What each file stores

```text
<dataDir>/
  settings.json                  defaults: theme, headless, browser path,
                                 horizon, visibility, AI label, parallel cap
  accounts.json                  account ids, labels, groups, colors,
                                 linked folders, per-account defaults
  profiles/<accountId>/
    browser-profile/             the persistent Chromium profile (cookies,
                                 localStorage, device tokens)
    cookies.txt                  optional Netscape fallback, injected when the
                                 profile has no session
    queue.json                   every row and its status
    library.json                 the last TikTok Studio sync
    account.lock                 PID lockfile, reclaimed when stale
    failures/                    full-page PNGs of failed jobs (newest 30)
    covers/                      cached TikTok posters for the Library
```

The data directory is created with owner-only permissions (`0700`), and
`cookies.txt` and `account.lock` are written `0600` on macOS and Linux. The JSON
files use normal file permissions inside that directory, so other users cannot
reach them anyway. The browser profile inherits Chromium's own permissions — it
is a normal browser profile, so treat the whole folder as sensitive.

### Privacy

- **Cookies stay on your computer.** There is no sync service, no account on our
  side, and no telemetry.
- **No API keys, no cloud calls.** The app drives your installed browser
  against `tiktok.com` and `tiktok.com/tiktokstudio`. Nothing is uploaded
  anywhere else. The only external links are ones you click (**Get Chrome**,
  **Open Studio**, **User Guide on GitHub**).
- **The session is a full login.** Anyone who copies `browser-profile/` or
  `cookies.txt` can act as that TikTok account. Back up accordingly, and sign
  out on TikTok if a backup leaks.

### Backup and migration to a new computer

Back up (app closed):

```bash
# macOS
cd ~/Library/Application\ Support
tar -czf ~/Desktop/tiktok-uploader-backup.tgz tiktok-uploader
```

Restore:

1. Install the app or CLI on the new machine.
2. Quit the app and stop any cron job.
3. Put the folder back in the same OS-specific location (or anywhere, with
   `TIKTOK_UPLOADER_HOME` pointing at it).
4. Start the app. Accounts, queues, sessions and library are all there.

Cookie files are tied to TikTok's servers, not to your machine, so a restored
profile normally works immediately.

**If a restore does not sign in** (TikTok invalidated the session, or the
archive lost the browser profile), re-run `tiktok-up login --account <id>` or
import fresh cookies. Only `accounts.json` and `settings.json` are needed to
recreate the account list; `browser-profile/` and `cookies.txt` carry the login.

**Deleting one account** through the app removes its whole
`profiles/<accountId>/` folder. To keep a queue or a session, copy that folder
first.

---

Need a shortcut, a schedule syntax reminder, or a fix for an error message?
See [HELP.md](HELP.md).
