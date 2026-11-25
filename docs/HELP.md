# TikTok Uploader — Quick Help

Cheat sheet, troubleshooting and FAQ. For the full walkthrough see
[USER_GUIDE.md](USER_GUIDE.md).

---

## Quick reference

### Keyboard shortcuts (desktop)

`Cmd` on macOS, `Ctrl` on Windows/Linux. Shortcuts are ignored while you are
typing in a field and while a dialog has focus.

| Shortcut | Action |
|---|---|
| `Cmd/Ctrl` + `0` | All Accounts overview |
| `Cmd/Ctrl` + `1…9` | Open the 1st–9th visible sidebar account |
| `Cmd/Ctrl` + `,` | Settings |
| `Cmd/Ctrl` + `/` or `F1` | Help Center |
| `Cmd/Ctrl` + `O` | Add Videos |
| `Cmd/Ctrl` + `Shift` + `O` | Add Folder |
| `Cmd/Ctrl` + `B` | Bulk Schedule (when schedulable rows exist) |
| `Cmd/Ctrl` + `L` | Toggle the Activity Log |
| `Cmd/Ctrl` + `Enter` | Open the Run confirmation (when runnable rows exist) |
| `Esc` | Close the open dialog |

`O`, `Shift+O`, `B` and `Enter` need an account open in the workspace; on the
All Accounts overview they do nothing. The same table, plus search and system
info, is in the Help Center (`F1`).

### Schedule syntax

Used by **Bulk Schedule** (desktop) and `--start` / `--every` / `--jitter` /
`--window` (CLI).

| Field | Accepted format | Examples |
|---|---|---|
| `start` | `YYYY-MM-DD HH:MM`, ISO, `today HH:MM`, `tomorrow HH:MM`; a date-time picker in the app | `2026-12-01 18:00`, `tomorrow 09:30` |
| `every` | number + `s` / `m` / `h` / `d`, minimum `5m` | `30m`, `12h`, `1d`, `90m`, `1.5h` |
| `jitter` | same duration format; random ± offset per slot | `10m`, `1h` |
| `window` | `hh:mm-hh:mm`, may wrap midnight | `09:00-21:00`, `22:00-02:00` |

Rules that always apply:

- Slots snap up to the next **5-minute** mark.
- Slots must be at least **20 minutes** ahead.
- Horizon: **10 days** standard, **30 days** for TikTok Studio.
- Draft and Private rows are never scheduled.

```bash
# preview
tiktok-up upload ./clips --account main \
  --start "tomorrow 18:00" --every 12h --jitter 15m --window "09:00-21:00" --dry-run
```

### Supported video files

`mp4` · `mov` · `avi` · `wmv` · `flv` · `webm` · `mkv` · `m4v` · `3gp` · `3g2` ·
`gif`

Folders include only direct children unless **Subfolders** (or `-r`) is on.
Hidden files are skipped. Empty (0-byte) files are ignored.

### Caption rules

| Thing | Value |
|---|---|
| Sidecar caption | `clip.mp4` + `clip.txt` → caption is the trimmed `clip.txt` contents (row shows a **TXT** pill) |
| Fallback caption | filename with TikTok's `26-11-01_abcdefghijk_` prefix stripped and `_` → space |
| Feed preview limit | ~150 characters (amber warning only) |
| Hard limit | 2,200 characters; above this the run is blocked |
| CLI opt-out | `--no-filename-caption` leaves the caption empty when there is no `.txt` |

### Exit codes (CLI)

| Code | Meaning | Typical cause |
|---|---|---|
| `0` | Success | Everything uploaded/scheduled, or a clean `--dry-run` / status command |
| `1` | Unexpected error | `doctor` checks failed, state unreadable, queue crashed |
| `2` | Usage error | Bad flag, missing file, unsupported video, invalid schedule or caption, `init` without a TTY |
| `3` | Auth required | Signed out, expired session, login redirect, captcha |
| `4` | Lock busy | Another process owns the account profile (CLI vs desktop) |
| `5` | Partial failure | Some jobs done, some failed |
| `6` | All failed | Jobs ran, none succeeded |

```bash
tiktok-up upload ./clips --account main --json
echo "exit=$?"
```

---

## Troubleshooting

### "No Chrome, Edge or Brave found" / "Could not start a Chromium browser"

**Likely cause:** no supported Chromium browser is installed where the app looks,
or the configured path is wrong.

1. Install [Google Chrome](https://www.google.com/chrome/) (or Brave/Edge).
2. Click **Re-check** in the Setup Wizard, or open **Settings** to see which
   browser is detected.
3. If Chrome is installed somewhere unusual, set the path:
   - Desktop: **Settings → Browser path** → **Browse…** and pick the binary
     (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` on macOS,
     `…\chrome.exe` on Windows).
   - CLI / cron: `export CHROME_PATH=/path/to/chrome`.
4. Verify launch order: `CHROME_PATH` → Settings path → Chrome → Brave → Edge →
   Chromium.
5. In cron, remember the service has a minimal environment — export
   `CHROME_PATH` in the crontab, not just in your shell.

### macOS says "TikTok Uploader is damaged" / Windows SmartScreen blocks launch

**Likely cause:** the builds are unsigned, and macOS quarantined the download.

1. macOS: move the app to **Applications**, then run once:
   `xattr -dr com.apple.quarantine "/Applications/TikTok Uploader.app"`.
2. Or right-click the app → **Open** → **Open** on first launch only.
3. Windows: **More info** → **Run anyway** in the SmartScreen dialog.
4. If it still refuses, confirm the download finished (compare the file size with
   the release page) and re-download.
5. Corporate machines may block unsigned apps by policy — ask IT, or use the CLI
   from source.

### "Not signed in" / session expired / login redirect / captcha (exit code 3)

**Likely cause:** TikTok invalidated the session, the account was used elsewhere,
or TikTok is challenging this network.

1. Desktop: click **Sign In** on the account (sidebar, or the signed-out
   banner under the tabs) and finish in the browser window — QR, 2FA and captcha
   all work there.
2. CLI: `tiktok-up login --account <id>`.
3. Prefer cookies? **Cookies → Import Chrome Cookies**, paste a fresh
   `sessionid`, and let it verify against TikTok.
4. Captcha during an upload: turn on **Show browser** and run again, then solve
   the challenge once in the window.
5. Re-check with `tiktok-up auth status --account <id>` (exit `3` means still
   signed out) or **Check All Sessions** in the overview.
6. If a different machine or VPN is in use, sign in again there — sessions are
   tied to TikTok's view of the client, not just the cookie value.

### "Locked by CLI" / "Account is locked by …" / exit code 4

**Likely cause:** another process (a cron run, a desktop upload, a login or a
library sync) currently owns that account's browser profile.

1. Look at `profiles/<accountId>/account.lock` — it records `pid`, `source` and
   `startedAt`.
2. Find the owner: `ps -p <pid> -o pid,command` (macOS/Linux) or Task Manager
   (Windows).
3. Let it finish, or stop it: **Stop** in the app, `Ctrl+C` for the CLI.
4. If the PID is **not alive**, do nothing — the next run reclaims the stale lock
   automatically (the app checks PID liveness before failing).
5. If the PID was reused by an unrelated process, delete the lock **only while
   no run is active**, then retry.
6. Do not run cron and the desktop app against the *same* account at the same
   time; different accounts are fine in parallel.

### "Slot is not schedulable" / a calendar date is disabled

**Likely cause:** the time is under 20 minutes away, past the horizon, or not on
TikTok's 5-minute grid.

1. Read the row badge: *Must be at least 20 min ahead* or *Exceeds N-day limit*.
2. Click **Fix Invalid Schedules** to shift expired slots to now + 30 minutes,
   spaced by the account's default interval.
3. Or set a new time manually — the picker rounds to 5-minute marks.
4. Check the horizon: **Settings → Schedule horizon** (or the account's
   override). Standard accounts: 10 days. TikTok Studio accounts: 30 days.
5. In the CLI, `--start` and `--every` must be used together, and
   `--max-schedule-days` must be 1–30.
6. Drafts and Private rows cannot be scheduled at all — clear one of those flags
   first.
7. `--dry-run` prints the resolved timestamps before anything launches.

### Upload fails mid-form, or hangs on "processing"

**Likely cause:** TikTok changed its DOM, the session died mid-batch, the video
is unreadable, or processing exceeded the timeout.

1. Open the failure screenshot on the row (stored in
   `profiles/<accountId>/failures/`, newest 30 kept) and read what TikTok showed.
2. Run `tiktok-up doctor --account <id>`. It checks the data directory, browser
   launch, session, and that the upload page still exposes its root selector.
3. If `doctor` reports `selectors … missing`, TikTok's markup changed. All
   selectors and waits live in `packages/core/src/selectors.ts` — that is the one
   file to update (`npm run build:cli` afterwards).
4. If the error mentions signing in, captcha or a login redirect, use **Retry
   with browser visible** on the row — it opens the sign-in window, then retries.
5. Confirm the file still exists and is not 0 bytes — a missing drive fails the
   row immediately with *Video file not found on disk*.
6. Processing has a hard timeout (about 3 minutes). Very large files or a slow
   connection can exceed it; retry, preferably with **Show browser** on to watch.
7. Use **Retry Failed** (or `tiktok-up queue retry-failed --account <id>`) —
   successful rows are never re-uploaded.

### TikTok Library sync says "Access Denied" or returns 0 videos

**Likely cause:** TikTok is rate-limiting the network, the session is not valid
for Studio, or the account genuinely has no posts.

1. Wait a few minutes and sync again — `Access Denied` is a temporary block, not
   a ban.
2. Re-check the session (`Check All Sessions`, or `tiktok-up auth status`).
3. Open `https://www.tiktok.com/tiktokstudio/content` in your own browser with
   the same account to confirm there is content to read.
4. Make sure the account is not locked by a running upload; sync needs the
   profile.
5. Try **Open Studio**, then sync again — the app prefers Studio's item-list
   response and falls back to reading the page.
6. If the account has more than 50 posts, use **Load more**; the first sync
   fetches 50.
7. Turn off a VPN/proxy that TikTok may treat as suspicious, then retry.

### Captions are missing sidecar text, or hashtags stay plain text

**Likely cause:** the sidecar is not next to the video, has the wrong name, is
empty, or the caption was overridden.

1. The sidecar must be `<video>.txt` in the **same folder**, same base name:
   `clip.mp4` → `clip.txt` (not `clip.mp4.txt`, not `captions/clip.txt`).
2. It must not be empty — an empty file is ignored and the filename is used.
3. Rows loaded from a sidecar show a **TXT** pill; no pill means the fallback
   filename was used.
4. Videos added before you created the `.txt` keep the old caption. Remove and
   re-add the row, or edit the caption inline.
5. CLI: pass no extra flags to get sidecar → filename. `--no-filename-caption`
   intentionally leaves captions empty without a sidecar.
6. Hashtags and mentions only become links **after** posting, on TikTok. The
   app inserts `#tag` / `@name` as text — make sure the tag starts with `#` and
   is not glued to another word (`##fyp` will not link).
7. Over 150 characters, the feed preview truncates — the post is fine, the
   preview is short. Over 2,200 the run is blocked until you shorten it.

### Run All Ready skips accounts, or an account sits in "Queued"

**Likely cause:** the account is signed out, locked, already running, has no
runnable rows, or the parallel cap is reached.

1. **Run All Ready** only starts accounts that are signed in, unlocked, and have
   pending or failed videos. Check the **Session** and **Queue** columns.
2. **Queued** means the cap is full. `maxConcurrentAccounts` defaults to 2
   (**Settings → Max parallel accounts**, choices 1–4). Raise it, or wait for a
   running account to finish.
3. **Cancel** on a queued account removes it from the waiting line.
4. A **Locked** chip means another process owns the profile — see the lock entry
   above.
5. If an account is skipped silently, it may have only `done`/`skipped` rows:
   re-queue from **Completed** first.
6. Confirm the app is not showing a stale state: **Check All Sessions** refreshes
   the table.

---

## FAQ

**Are my cookies uploaded anywhere?**

No. Cookies live only in `profiles/<accountId>/browser-profile/` (plus an
optional `cookies.txt` fallback, written `0600`). There is no cloud service, no
account on our side, no telemetry, and no API key. The app talks to TikTok and
nothing else.

**Can several accounts upload at the same time?**

Yes. Each account has its own browser profile and lock, so they are independent.
The desktop app runs at most `maxConcurrentAccounts` at once (default 2, up to
4) and queues the rest; the CLI can run different accounts in parallel from
separate processes. The same account can never run twice — the second attempt
exits with code `4`.

**What happens if I close the laptop lid during a run?**

While a batch is running the app holds a power-save blocker that stops the
system from idle-suspending. Closing the lid still suspends on most laptops, so
uploads stop mid-run. Nothing is lost: every row and status change is written to
`queue.json`, so after waking you can **Retry Failed** (or run
`tiktok-up queue retry-failed`). Slots that passed while asleep fail with *no
longer 20 minutes ahead* — use **Fix Invalid Schedules** to move them forward.
For truly unattended work, run the CLI on a machine that stays awake.

**Does scheduling mean the app has to stay open until the post time?**

No. The run uploads each video immediately and sets TikTok's publish time;
TikTok publishes at that time even if your computer is off. What you must do is
run the queue **before** the first slot — TikTok requires at least 20 minutes of
lead. Stopping a run early leaves the remaining rows **Skipped**, unscheduled.

**Can I use the CLI and the desktop app together?**

Yes, they share the same data directory and profiles. A login in one is a login
in the other, and both see the same queue. The only rule: not at the same moment
for the same account. The second one gets exit code `4` (or a **Locked by CLI**
/ **Busy (sync/login)** chip) until the first releases the lock.

**When can I schedule 30 days ahead?**

Only TikTok Studio accounts get the longer horizon. Set **Settings → Schedule
horizon → 30 days**, or per account in **Account Settings**, or
`tiktok-up upload … --max-schedule-days 30`. This raises the app's own cap; if
TikTok still disables far dates in its calendar, your account is on the standard
10-day limit — set it back to 10 so the app does not promise slots TikTok will
reject.

**Where do I find logs and failure screenshots?**

Desktop: the **Activity Log** drawer (`Cmd/Ctrl+L`, copy button included) and
the screenshot link on a failed row. On disk:
`profiles/<accountId>/failures/*.png` (newest 30). CLI: stdout/stderr, or
NDJSON with `--json`; `/var/log/tiktok.jsonl` in the cron examples.

**How do I start over completely?**

Quit the app, then move or delete the data directory (see
[USER_GUIDE.md §10](USER_GUIDE.md#10-data-directory-privacy--backups)). For a
temporary clean profile without touching your real one:

```bash
TIKTOK_UPLOADER_HOME=/tmp/tt-fresh npm run dev:desktop
```

**Something is broken and I do not know where to start.**

Run `tiktok-up doctor --account <id>` first — it checks the data directory,
browser, session and upload selectors in one pass. Then open the **Help Center**
(`F1` or `Cmd/Ctrl+/`), which has the same content offline.
