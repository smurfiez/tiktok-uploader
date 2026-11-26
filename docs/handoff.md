# Optimization, Usability, Onboarding & Documentation Plan

> **Status:** Applied — all four phases implemented and verified (2026-11-26).
> **Applied:** commits `6ab6830`..`5681a9b` on `main` (not pushed).
> **Verification:** `npm run typecheck`, `npm test` (217/217, 16 files), `npm run build:cli`, and `npm run build -w @tiktok-uploader/desktop` all pass at `5681a9b`.
> **Still manual:** the browser/TikTok smoke checklist at the end needs a live session.
> **Previous handoff:** All 8 review fixes from the prior cycle were applied in `667eb4a` and archived in git history (`cec09df`).
> **Scope:** Deep audit of `packages/core`, `packages/cli`, `packages/desktop`, and `docs/`, covering:
> 1. Critical bugs & performance optimizations
> 2. Usability & React architecture improvements
> 3. First-Time Setup Wizard (Desktop + optional CLI `init`)
> 4. User Guide (`docs/USER_GUIDE.md`), Quick Help (`docs/HELP.md`), and In-App Help Center
>
> **Conventions (from `AGENTS.md`):**
> - Every Markdown file lives in `docs/`, except `README.md` and `AGENTS.md`.
> - `packages/core` must never import `electron`; desktop renderer only talks to `window.api`.
> - All TikTok URLs, waits, and selectors stay in `packages/core/src/selectors.ts`.
> - Keep `packages/desktop/src/preload/index.d.ts`, `preload/index.ts`, and `main/ipc.ts` in lockstep.
> - Style: no semicolons, single quotes, 2-space indent. Verify with `npm run typecheck`, `npm test`, `npm run build:cli`, and `npm run build -w @tiktok-uploader/desktop`.

---

## Completion Record

### Phase 1 — critical bugs & core performance
- Same-month schedules no longer click Previous month (`calendarSteps(m, m) === 0`; `pickDate` skips the arrows).
- Sidecar `<video>.txt` captions are the single caption source across core (`defaultCaption` / `inspectVideo`), desktop (`videos:inspect` for picker, folder, drag-drop and scan) and CLI (filename fallback + `--no-filename-caption`); the renderer's duplicate extension list is gone.
- Upload time sinks removed: bounded overlay waits (2.5s / 1.5s / 0.8s), absent Duet/Stitch toggles skipped, dialog listener cleaned, fast caption fill + whitespace-safe hashtag tokenizing, explicit processing timeout, cookie-first session check, and missing/empty-file preflight before Chromium launches.
- Library sync skips cached covers; orphan pruning never deletes referenced covers; failure screenshots keep the newest 30.
- Added `detectBrowsers` + `system:diagnostics` / `pick-browser` / `open-data-dir`, an mtime-cached `accounts:list`, `AccountSummary.queued`, and honest `queue:stop` for queued accounts.

### Phase 2 — desktop UX
- `App.tsx` split into `Sidebar`, `LogDrawer`, `QueueWorkspace` and `useKeyboardShortcuts`; `JobRow` / `CompletedRow` are memoized with stable id callbacks, so log events no longer re-render every row.
- Queue multi-select bulk bar (visibility, flags, hashtags, clear schedules, copy, remove), Up/Down reordering, active-row-only schedule repair on the 5-minute grid, and a `TXT` pill for sidecar captions.
- Settings Browse + live browser detection (including a stale configured-path warning) + Open Data Folder; signed-out banner; clickable session re-check; headed sign-in retry for auth/captcha failures; queued badge + Cancel; shortcuts `Cmd/Ctrl+, O Shift+O B L Enter`.
- `launchContext` now launches exactly what `detectBrowsers` reports (including Chromium and per-user Brave).

### Phase 3 — onboarding
- `Settings.onboardingCompleted`; `shouldShowWizard` silently marks existing installs complete; four-step wizard (browser, account, sign-in, defaults) with re-run from Settings and safe dismissal; the wizard sets `defaultAccount` when it creates an account.
- `tiktok-up init` interactive setup with non-TTY guidance and a clean Ctrl-D cancel.

### Phase 4 — documentation & help
- `docs/USER_GUIDE.md` (10 sections) and `docs/HELP.md` (cheat sheet, 9 troubleshooting entries, FAQ), verified against the code.
- Offline in-app Help Center (search + four tabs + live diagnostics), sidebar Help button, native Help menu (F1), and a GitHub-only external-link allowlist for the full guide.
- CLI help examples, cookie auto-detection (JSON / header / sessionid / Netscape) + `--verify`, and a fix for single-object JSON exports; README and site browser order corrected to Chrome → Brave → Edge.

### Rulings made during implementation
- Implemented on `main` (no worktree); the finished uncommitted `browser-missing` work was committed separately (`d1ce803`) so later refactors could not entangle it.
- Lock label: `desktop` → `Busy (sync/login)`, `queue` / `doctor` → `Locked by CLI`, other sources → `Locked by <source>`.
- "Retry with browser visible" signs in headed first, then runs only the failed job, because a raw headed queue run cannot survive an `AuthError`.
- Added `runQueue.onlyJobIds` / `queue:start.jobIds` for that single-row retry; it preserves lock, preflight, persistence and the stop sweep.
- The renderer uses a local duration parser because it cannot import core runtime helpers through the bundled CJS.
- The wizard seeds step 2 from the current account on a re-run (prevents a duplicate).
- Help stacks over an open edit modal; Escape closes only the top-most overlay.
- Cover pruning deletes only unreferenced covers (no 200-file cap), so a library loaded past 200 does not re-download every sync.
- Parked: if `settings.set` fails immediately after account creation in the wizard, a retry can create a duplicate account (rare disk/permission failure).

### Live smoke run (2026-11-26)
Ran the queued draft on account `Demo` with `tiktok-up queue retry-failed --account Demo --headed`; it reached TikTok and saved the draft. Two live UI drifts were fixed on top of the plan (`5173048`):
- the AI-generated label now enables without a "Turn on" confirmation, so that click is optional and bounded;
- saving a draft while the copyright check is still running shows a "Save draft?" dialog, so the runner clicks **Save anyway** when it appears.

### Manual checks still required
The remaining checklist items still need a live session: a real sign-in/captcha, a same-month scheduled post, sidecar captions through all four add paths, a bulk run/queued cancel, the native Help menu/F1, and a second library sync timing.

---

## Executive Summary

A line-by-line review of the codebase surfaced several **high-impact bugs and silent time sinks** alongside clear opportunities to make the app much easier to adopt and operate daily:

- **Correctness bugs found:**
  1. `pickDate()` in `upload.ts` calls `calendarSteps(shown, month)` without guarding `shown === month`; because `calendarSteps(m, m)` returns `-1`, **scheduling any video in the current month clicks "Previous month"**.
  2. **Sidecar `<video>.txt` captions are never loaded in the Desktop app** (`listVideos()` only calls `filenameTitle()`, `addVideos()` only uses `stem()`, and `sidecarTitle()` is only called in the CLI — while the CLI never falls back to `filenameTitle()`).
  3. `goToUpload()` registers `page.on('dialog', ...)` *after* `page.reload()` and never removes it, missing `beforeunload` dialogs and leaking listeners across batches.
  4. `VIDEO_EXT` in the Desktop renderer omits `3gp`, `3g2`, and `gif` that Core's `SUPPORTED_VIDEO_TYPES` supports.
- **Major speed/efficiency wins:**
  1. `setInteractivity()` calls `isChecked()` with the 30-second default timeout — missing optional toggles (e.g. Duet/Stitch) stall uploads for **up to 60–90 seconds per video**.
  2. `removeCookiesBanner()`, `removeSplitWindow()`, and `dismissOnboardingTour()` pass `{ timeout }` to Playwright's `locator.isVisible()`, which **ignores timeouts and checks instantaneously**, risking missed overlays.
  3. `checkSession()` navigates to TikTok's heavy home video feed (`PATHS.main`) just to inspect `sessionid`, causing double page loads before `upload` and `library:sync`.
  4. `syncAccountLibrary()` re-downloads up to 50 cover JPGs on every sync even when already cached on disk, and never prunes old covers or `failures/*.png`.
  5. `accounts:list` (`summarize()`) synchronously reads and parses every account's `queue.json` on every IPC call; every log line in `App.tsx` (1,701 lines) re-renders the entire `QueueTable`.
- **Usability & onboarding gaps:**
  1. Zero-account first run shows a single card with no browser check, no guided TikTok connection, and no defaults setup.
  2. Settings → Browser Path is a raw text input with no native Browse button or live browser detection.
  3. No in-app help, keyboard shortcut sheet, troubleshooting guide, or standalone `docs/USER_GUIDE.md` / `docs/HELP.md`.
  4. No multi-select bulk editing on queue rows, no drag/reorder of queue order, no one-click "Shift expired schedules forward", and no cancel button for accounts queued behind `maxConcurrentAccounts`.

---

## Phase 1 — Critical Bugs & Core Engine Optimizations

> **Goal:** Fix real correctness bugs and cut per-video / sync latency without changing public contracts.

### 1.1 Fix Same-Month Calendar Navigation Bug
- **Files:**
  - `packages/core/src/schedule.ts` (lines 234–238)
  - `packages/core/src/uploader/upload.ts` (lines 338–355)
  - `packages/core/tests/schedule.test.ts` (lines 293–305)
- **Root Cause:** `calendarSteps(shown, month)` computes `delta = (((target - current) % 12) + 12) % 12` and returns `delta >= 1 && delta <= 2 ? delta : -1`. When `shown === month`, `delta === 0` returns `-1`, so `pickDate()` clicks `arrows.first()` (Previous month).
- **Implementation:**
  1. In `schedule.ts`:
     ```ts
     export function calendarSteps(currentMonth: number, targetMonth: number): number {
       const delta = (((targetMonth - currentMonth) % 12) + 12) % 12
       if (delta === 0) return 0
       return delta <= 2 ? delta : -1
     }
     ```
  2. In `upload.ts` (`pickDate`):
     ```ts
     const steps = calendarSteps(shown, month)
     if (steps !== 0) {
       const arrows = page.locator(SELECTORS.schedule.calendarArrows)
       if (steps === -1) {
         await arrows.first().click()
       } else {
         for (let step = 0; step < steps; step++) await arrows.last().click()
       }
     }
     ```
  3. Update `packages/core/tests/schedule.test.ts`: assert `expect(calendarSteps(1, 1)).toBe(0)` and keep far-month wrap tests (`calendarSteps(1, 4) === -1`, `calendarSteps(1, 11) === -1`).

### 1.2 Unify Sidecar + Filename Caption Resolution Across Core, Desktop & CLI
- **Files:**
  - `packages/core/src/videos.ts`
  - `packages/core/src/types.ts` (add optional `captionSource?: 'sidecar' | 'filename'` on `VideoItem` if useful for UI badge)
  - `packages/cli/src/index.ts` (line 339)
  - `packages/desktop/src/main/ipc.ts` (add `videos:inspect` IPC channel)
  - `packages/desktop/src/preload/index.ts` & `index.d.ts`
  - `packages/desktop/src/renderer/src/App.tsx` (lines 457–492, 544–559)
  - `packages/desktop/src/renderer/src/utils.ts` (line 24)
- **Root Cause:**
  - `videos.ts:listVideos()` sets `title: filenameTitle(fullPath)` and never calls `sidecarTitle()`.
  - Desktop `addVideos()` calls `stem(p)` directly (no sidecar read, no TikTok render-prefix stripping).
  - CLI `buildJobs()` calls `sidecarTitle(path) ?? ''` (never falls back to `filenameTitle()`, contradicting `AGENTS.md`).
  - Renderer's `VIDEO_EXT` regex omits `3gp`, `3g2`, `gif`.
- **Implementation:**
  1. In `packages/core/src/videos.ts`:
     - Add `defaultCaption(videoPath: string): { caption: string; source: 'sidecar' | 'filename' }` returning `sidecarTitle(videoPath)` when present, else `filenameTitle(videoPath)`.
     - Add `inspectVideo(videoPath: string): VideoItem | null` (checks `isSupportedVideo`, `statSync`, size > 0, populates `title` via `defaultCaption(videoPath).caption` and optional `hasSidecar: boolean`).
     - Update `listVideos()` to populate `title` using `sidecarTitle(fullPath) ?? filenameTitle(fullPath)`.
  2. In `packages/desktop/src/main/ipc.ts`:
     - Add `videos:inspect` accepting `string[]` (mixed files and folders, with `{ recursive?: boolean }`), expanding directories via `listVideos` and single files via `inspectVideo`, returning `VideoItem[]`.
     - Replace renderer's `expandPaths()` + `VIDEO_EXT` regex with `window.api.videos.inspect(paths, { recursive })`. This eliminates the `VIDEO_EXT` drift AND makes drag-and-drop, Add Videos, Add Folder, and Scan Folder all read `<video>.txt` sidecars identically!
  3. In `packages/cli/src/index.ts`:
     - Use `sidecarTitle(files[index]) ?? filenameTitle(files[index])` by default; add `--no-filename-caption` flag for users who prefer empty captions when no `.txt` sidecar exists.
  4. Add unit tests in `packages/core/tests/videos.test.ts` verifying `listVideos()` prefers `.txt` sidecar over filename and `inspectVideo()` handles `3gp`/`3g2`/`gif`.

### 1.3 Eliminate Upload Bottlenecks & Fix Playwright Wait Semantics
- **Files:** `packages/core/src/uploader/upload.ts`, `packages/core/src/uploader/auth.ts`, `packages/core/src/queue.ts`, `packages/core/src/selectors.ts`
- **Changes:**
  1. **Bounded short waits for optional overlays (`upload.ts:93–153`):**
     - Replace broken `locator.isVisible({ timeout })` calls with a small helper:
       ```ts
       async function waitVisible(locator: Locator, timeoutMs: number): Promise<boolean> {
         try {
           await locator.waitFor({ state: 'visible', timeout: timeoutMs })
           return true
         } catch {
           return false
         }
       }
       ```
     - Use `waitVisible(button, 2_500)` in `removeCookiesBanner`, `waitVisible(window, 2_500)` in `removeSplitWindow`, and `waitVisible(button, 1_500)` in `dismissOnboardingTour` (after step 0, use `800ms` so absent tours finish promptly instead of burning seconds or missing delayed popups).
  2. **Stop 30s stalls on optional interactivity checkboxes (`upload.ts:155–171`):**
     - Guard each toggle with `if (await box.count() === 0) continue` or `isChecked({ timeout: 2_500 })` + `click({ timeout: 2_500 })`. Saves 30–90 seconds per video whenever Duet/Stitch is omitted by TikTok.
  3. **Fix dialog listener leak & timing (`upload.ts:79–91`):**
     - Register `page.once('dialog', (d) => void d.accept())` *before* `await page.reload()` and clean it up in `finally` if no dialog fired.
  4. **Fast-path captions + newline safety (`upload.ts:173–206`):**
     - If `!description.includes('#') && !description.includes('@')`, use `await field.fill(description)` directly (instant vs. slow per-character typing).
     - When `#` or `@` are present, tokenize preserving whitespace/newlines (`description.split(/(\s+)/)`) instead of `description.split(' ')` so `#tag\nnext` does not corrupt the hashtag lookup, and trim fixed sleeps (`sleep(1000)` → `sleep(250)` + `waitFor`).
  5. **Explicit timeout error & captcha polling while waiting for upload processing (`upload.ts:427–477`):**
     - Extract `waitUntilActionable(page, locator, isReady, label)` polling every `1_000ms` (instead of `2_000ms`), checking `assertSignedIn(page)` every ~10s during long uploads, and throwing `new UploadError('Timed out waiting for TikTok to finish processing the video')` if `TIMING.uploadingWait` elapses without becoming ready.
  6. **Fast cookie-first session check & avoid double navigation (`auth.ts:38–98`, `queue.ts`, `library.ts`):**
     - Add `hasSessionCookie(context: BrowserContext): Promise<boolean>` inspecting `await context.cookies('https://www.tiktok.com')`.
     - In `ensureAuthenticated()`: if `hasSessionCookie(context)` is true, skip the full `PATHS.main` navigation and let the caller's target page (`PATHS.upload` or `PATHS.content`) verify live auth via `assertSignedIn(page)`! Only visit `PATHS.main` when injecting fallback `cookies.txt` or during standalone `inspectAccount()` (where we can block heavy `media`/`image`/`font` routes via `page.route()` to cut check time by ~60–75%).
  7. **Pre-flight file check in `runQueue()` (`queue.ts:184–205`):**
     - Before calling `uploadVideo()`, verify `existsSync(job.videoPath)` and `statSync(job.videoPath).size > 0`. If missing/empty, immediately mark the job `failed` with `"Video file not found on disk: <path>"` without opening TikTok or taking a bogus screenshot.
     - If *all* runnable jobs fail pre-flight (e.g., external drive unmounted), fail them and return before even launching Chromium.

### 1.4 Optimize Library Sync, Cover Caching & Failure Screenshot Retention
- **Files:** `packages/core/src/uploader/library.ts`, `packages/core/src/queue.ts`
- **Changes:**
  1. **Incremental cover caching (`library.ts:456–469`):**
     - Check `existsSync(join(covers, `${item.id}.jpg`))` before calling `context.request.get(item.coverUrl)`. Skip existing non-empty covers; on repeat syncs of 50 videos this eliminates ~50 HTTP fetches.
     - After writing `library.json`, prune orphaned `.jpg` files in `covers/` not present in `library.items` (keep a cap of e.g. 200 covers).
  2. **Block heavy media on Studio sync (`library.ts`):**
     - Before `page.goto(PATHS.content)`, abort `media` resource types (`route.request().resourceType() === 'media'`) so Studio doesn't auto-buffer video previews while syncing metadata.
  3. **Prune old failure screenshots (`queue.ts:272–286`):**
     - After writing a failure PNG, keep the 30 most recent files in `profiles/<id>/failures/` and unlink older ones so long-running cron setups never fill disk.
  4. **Update stale top-of-file comment** in `library.ts:6–7` to describe `tt-cover://` local cover caching accurately.

### 1.5 Add Non-Launching Browser Detection API & Cache `accounts:list` Summaries
- **Files:**
  - `packages/core/src/uploader/browser.ts`
  - `packages/core/src/index.ts`
  - `packages/desktop/src/main/ipc.ts`
  - `packages/desktop/src/preload/index.ts` & `index.d.ts`
- **Changes:**
  1. **Pure browser detection (`browser.ts`):**
     - Export `DetectedBrowser` (`{ name: 'Chrome' | 'Brave' | 'Edge' | 'Chromium' | 'Custom'; path: string; source: 'env' | 'settings' | 'auto' }`) and `detectBrowsers(configuredPath?: string): { selected: DetectedBrowser | null; found: DetectedBrowser[] }`.
     - Check macOS (`/Applications/Google Chrome.app/...`, Brave, Edge), Windows (`PROGRAMFILES`, `PROGRAMFILES(X86)`, `LOCALAPPDATA` for Chrome/Brave/Edge), and Linux (`google-chrome`, `google-chrome-stable`, `brave-browser`, `microsoft-edge`, `chromium`, `chromium-browser`).
     - Reuse this list inside `launchContext` and expose via IPC `system:diagnostics` returning `{ appVersion, platform, dataDir, browser: detectBrowsers(settings.browserPath) }`.
  2. **Cache `summarize()` in `main/ipc.ts`:**
     - Maintain a small `Map<string, { mtimeMs: number; stats: QueueStats }>` keyed by `accountId` so `accounts:list` only re-parses `queue.json` when `statSync(queuePath(id)).mtimeMs` changes.
  3. **Expose `queued` state for `Run All Ready`:**
     - Add `queued: boolean` to `AccountSummary` (`pendingBatch.some((item) => item.accountId === account.id)`).
     - Fix `queue:stop` to return `{ stopped: true }` when removing an account from `pendingBatch` (currently returns `{ stopped: false }` if the account was queued but not yet started!), and emit a synthetic refresh or `queue-done` notification so UI badges update immediately.

---

## Phase 2 — Usability & Desktop Architecture Improvements

> **Goal:** Make daily queue curation, multi-account management, and error recovery noticeably faster and less error-prone, while breaking up `App.tsx` so the UI stays crisp under load.

### 2.1 Refactor `App.tsx` & Eliminate Log-Driven Table Re-Renders
- **Files:**
  - `packages/desktop/src/renderer/src/App.tsx` (currently 1,701 lines)
  - New focused components/hooks under `packages/desktop/src/renderer/src/`:
    - `components/Sidebar.tsx`
    - `components/LogDrawer.tsx`
    - `components/QueueWorkspace.tsx`
    - `hooks/useKeyboardShortcuts.ts`
- **Why:** Currently, every `job-stage` or `log` IPC event triggers `setLogs()` at the root of `App.tsx`, re-rendering all `JobRow` components and recreating inline `onChange`/`onRemove` closures.
- **Implementation:**
  1. Wrap `JobRow` and `CompletedRow` in `React.memo`, changing `onChange(patch)` → `onChange(id, patch)` and `onRemove()` → `onRemove(id)` so callbacks stay referentially stable via `useCallback`.
  2. Extract `Sidebar`, `LogDrawer`, and `QueueWorkspace` out of `App.tsx`.
  3. Fix `AccountChip` lock label (`AccountChip.tsx:27`): instead of always saying `"Locked by CLI"`, display `"Locked by CLI"` when `lockSource` isn't `'desktop'`, or `"Busy (sync/login)"` when another desktop operation holds the lock.

### 2.2 Queue Productivity: Multi-Select, Bulk Edit, Reordering & Smart Schedule Fix
- **Files:**
  - `packages/desktop/src/renderer/src/components/JobRow.tsx`
  - `packages/desktop/src/renderer/src/components/QueueWorkspace.tsx` (extracted from `App.tsx`)
  - `packages/desktop/src/renderer/src/components/ConfirmModal.tsx`
  - `packages/desktop/src/renderer/src/styles.css`
- **Features:**
  1. **Row Selection & Floating Bulk Action Bar:**
     - Add a checkbox column (with header Select All / indeterminate state) to the Queue table.
     - When ≥1 row is selected, display a compact contextual bar above the table:
       - **Visibility** (`Everyone` / `Friends` / `Private`)
       - **Flags** (toggle `AI`, `Draft`, `Comment`, `Duet`, `Stitch` across selected)
       - **Append Hashtags…** (small popover to append e.g. `#fyp #brand` to all selected captions without exceeding 2,200 chars)
       - **Clear Schedules**, **Copy to Accounts**, **Remove Selected**
  2. **Queue Reordering:**
     - Add subtle Up/Down buttons (or drag-handle reordering) on `JobRow` so users can control upload/stagger order before running **Bulk Schedule**.
  3. **One-Click "Shift Past Schedules Forward":**
     - If one or more queued rows have `validateRowSchedule() === 'error'` (e.g., queue sat overnight and slots are now <20 min ahead), display a subtle inline warning bar above the queue AND in `ConfirmModal` with a **"Fix Invalid Schedules"** button that opens `BulkModal` pre-targeted at runnable rows or shifts invalid slots forward by the account's default interval starting at `now + 30m` (rounded to 5-min grid).
  4. **Sidecar Caption Indicator:**
     - When a row's caption was loaded from `<video>.txt`, show a subtle `TXT` pill in `.caption-meta` so users immediately trust that their sidecar file was picked up.

### 2.3 Actionable Auth, Error Recovery & Settings Ergonomics
- **Files:**
  - `packages/desktop/src/renderer/src/components/SettingsModal.tsx`
  - `packages/desktop/src/renderer/src/components/JobRow.tsx`
  - `packages/desktop/src/renderer/src/components/AccountsOverview.tsx`
  - `packages/desktop/src/main/ipc.ts` & `preload/index.{ts,d.ts}`
- **Improvements:**
  1. **Settings Modal Upgrades (`SettingsModal.tsx`):**
     - Add a **Browse…** button next to **Browser path** (new IPC `system:pick-browser` opening a file picker for `.app` / `.exe` / executable) + a live detection status line (`Detected: Google Chrome` in green, or `No browser detected` in amber).
     - Add an **Open Data Folder** button (IPC `system:open-data-dir` calling `shell.openPath(dataDir())`) so users can access `failures/`, `queue.json`, and `cookies.txt` in one click.
     - Add a **Re-run Setup Wizard** button.
  2. **Inline Signed-Out Banner & Clickable Session Refresh:**
     - When the active account is signed out (`!currentAccount.signedIn`), show a slim, dismissible banner below the workspace tabs: *"This account isn't signed in to TikTok yet."* with **Sign In** and **Import Chrome Cookies** buttons.
     - Allow clicking `AccountChip` to force a fresh session check (bypassing the 5-minute auto-check cache) with a tooltip `"Click to re-check session"`.
  3. **Actionable Row Errors (`JobRow.tsx`):**
     - If `job.error` matches `/captcha|login|expired|signed in/i`, render a one-click **"Retry with browser visible"** button next to the failure screenshot link.
  4. **Queued Account Cancellation (`AccountsOverview.tsx` & `Sidebar.tsx`):**
     - When `account.queued` is true (waiting in `pendingBatch`), show a `Queued` badge and a **Cancel** button that calls `window.api.queue.stop(account.id)`.
  5. **Global Keyboard Shortcuts (`useKeyboardShortcuts.ts`):**
     - Keep `Cmd/Ctrl+0` (Overview) and `Cmd/Ctrl+1…9` (Accounts), and add:
       - `Cmd/Ctrl+,` → Open Settings
       - `Cmd/Ctrl+/` or `F1` → Open Help Center
       - `Cmd/Ctrl+O` → Add Videos
       - `Cmd/Ctrl+Shift+O` → Add Folder
       - `Cmd/Ctrl+B` → Open Bulk Schedule (when schedulable rows exist)
       - `Cmd/Ctrl+L` → Toggle Activity Log
       - `Cmd/Ctrl+Enter` → Open Run Confirmation (when runnable rows exist)

---

## Phase 3 — First-Time Setup Wizard

> **Goal:** Take a brand-new user from fresh install to a verified browser, created account, signed-in TikTok session, and sensible defaults in under 90 seconds — with zero friction and full skipability.

### 3.1 Persistence & Trigger Rules
- **Files:** `packages/core/src/types.ts`, `packages/core/src/settings.ts`, `packages/desktop/src/renderer/src/App.tsx`
- **Data Model:**
  - Add `onboardingCompleted?: boolean` to `Settings` (default `undefined` in `DEFAULT_SETTINGS`, treated as `false` when no accounts exist).
- **Smart Trigger Logic (in `App.tsx` bootstrap):**
  - If `list.length > 0 && loaded.onboardingCompleted === undefined`: silently persist `{ onboardingCompleted: true }` so **existing users upgrading never see the wizard unexpectedly**.
  - If `list.length === 0 && !loaded.onboardingCompleted`: open `<OnboardingWizard />` automatically on launch.
  - Always re-openable anytime via **Help → Run Setup Wizard** or **Settings → Re-run Setup Wizard**.

### 3.2 Four-Step Desktop Wizard (`OnboardingWizard.tsx`)
- **Component:** `packages/desktop/src/renderer/src/components/OnboardingWizard.tsx` (reuses `<Modal size="lg">` styling and CSS tokens from `styles.css`).
- **Step Indicator:** Clean 4-step progress bar (`1. Browser` → `2. Account` → `3. Sign In` → `4. Defaults`), with **Back**, **Skip setup**, and primary **Continue** buttons.

| Step | Title | What the User Sees & Does | IPC / Core Calls |
|---|---|---|---|
| **1** | **Welcome & Browser Check** | 2-sentence explanation ("Drives your own Chrome, Brave, or Edge locally — no API keys, no cloud"). Live status card showing detected browser + path, or amber warning with **Get Chrome** + **Browse…** + **Re-check**. Optional quick **Appearance** segmented control (`System / Light / Dark`). | `system:diagnostics`, `system:pick-browser`, `settings:set`, `shell:open-external` |
| **2** | **Create Your First Account** | Account name input (default placeholder `"Brand Main"`), optional **Color accent** swatches, optional **Linked source folder** picker with hint (*"Link a folder to scan new videos in one click"*). If an account was already created during this wizard run and the user went Back, updates it instead of creating a duplicate. | `accounts:add`, `accounts:update`, `videos:pick-folder` |
| **3** | **Connect to TikTok** | Two clear cards side-by-side: **(A) Sign In with Browser (Recommended)** — launches headed browser window, shows spinner + *"Finish signing in to TikTok in the browser window that opened"* + auto-shows green checkmark on completion; **(B) Import Chrome Cookies** — opens `ImportCookiesModal` (supports DevTools `sessionid`, JSON, or Netscape `.txt`). Includes **"Skip for now"** link so users can stage videos before signing in. | `auth:login`, `auth:import-cookies-text`, `auth:import-cookies` |
| **4** | **Defaults & Ready to Upload** | Plain-English quick settings: **Schedule horizon** (`10 days — Standard` vs `30 days — TikTok Studio`), **Default visibility** (`Everyone` / `Friends` / `Private`), **Default AI-generated label** (`On` / `Off`), **Upload mode** (`Headless in background` vs `Show browser`). Finish footer with **"Add First Videos"** (completes wizard + opens video picker), **"Add Folder"**, or **"Go to Workspace"**. | `settings:set({ ..., onboardingCompleted: true })`, `videos:pick` / `videos:pick-folder` |

- **Edge Cases to Handle:**
  - If the user closes the wizard via `Esc` / `×` / **Skip setup**, prompt or persist `onboardingCompleted: true` so it doesn't nag on every launch, and show a toast: *"You can re-run the setup wizard anytime from Help."*
  - If the browser is missing at Step 1, still allow **Skip** (in case they want to install Chrome later), but warn at Step 3 before launching `auth:login`.

### 3.3 Optional CLI Onboarding (`tiktok-up init`)
- **File:** `packages/cli/src/index.ts`
- Add `tiktok-up init` interactive TTY command using Node's built-in `node:readline/promises` (zero new dependencies):
  1. Checks writable data dir & runs `detectBrowsers()` (prints detected browser or instructions to set `CHROME_PATH`).
  2. Prompts for default account ID & label (creates via `addAccount`, saves as `settings.defaultAccount`).
  3. Asks schedule horizon (`10` or `30`) and default AI label (`y/n`), saves to `settings.json`.
  4. Offers to launch `loginInteractive` now (`Y/n`).
  5. Prints a ready-to-run `tiktok-up upload ./clips --dry-run` example.
- Non-TTY invocation exits with `ExitCode.Usage` and prints the equivalent non-interactive commands.

---

## Phase 4 — Help File, User Guide & In-App Help Center

> **Goal:** Deliver complete, clear, zero-jargon documentation for both Desktop and CLI users, available both as standalone Markdown files in `docs/` and offline inside the Desktop app.

### 4.1 Complete User Guide (`docs/USER_GUIDE.md`)
Create `docs/USER_GUIDE.md` structured as a progressive walkthrough:
1. **Overview & Requirements** — Desktop vs CLI (shared profiles), supported OSes, browser requirement (Chrome → Brave → Edge auto-discovery order, matching `159bba1`).
2. **Installation & First Launch** — macOS Gatekeeper (right-click → Open + `xattr -dr com.apple.quarantine` fix), Windows SmartScreen ("More info → Run anyway"), Linux AppImage/deb, and building CLI from source (`npm run build:cli && npm link packages/cli`).
3. **First-Time Setup** — Walkthrough of the 4-step Setup Wizard (Desktop) and `tiktok-up init` (CLI).
4. **Managing Accounts & Signing In**:
   - Adding, labeling, grouping, color-coding, and deleting accounts.
   - Method A: **Sign In** (headed browser, handles QR / 2FA / captcha).
   - Method B: **Import Chrome Cookies** (DevTools `sessionid`, Cookie-Editor JSON, Netscape `.txt`, Cookie header) and **Export Cookies**.
   - Linked source folders, per-account subfolder toggle, and per-account defaults (visibility, AI label, 10/30-day horizon, bulk defaults).
5. **Building & Editing Your Upload Queue**:
   - Drag-and-drop onto the workspace OR directly onto any sidebar account.
   - Add Videos, Add Folder, Subfolders toggle, and Scan Folder.
   - How captions work: `<video>.txt` sidecar files vs cleaned filename fallback, 150-char feed truncation warning, 2,200-char hard limit, `#hashtags` and `@mentions`.
   - Per-row flags (Visibility, Draft, AI label, Comment, Duet, Stitch), multi-select bulk actions, reordering, and **Copy to Accounts**.
6. **Scheduling & Bulk Staggering**:
   - TikTok's scheduling rules (5-minute grid, ≥20 min lead time, 10-day standard / 30-day Studio cap, Draft & Private exclusions).
   - Bulk Schedule explained with concrete examples (`every: 12h`, `jitter: 15m`, `window: 09:00-21:00`, overnight wrapping like `22:00-02:00`).
   - Fine-tuning individual slots and fixing expired schedules.
7. **Running Uploads & Multi-Account Overview**:
   - Pre-Run Confirmation modal, Headless vs **Show browser**, live progress bar, graceful **Stop** (`Stopping…`), Activity Log & failure screenshots.
   - **Completed** tab (Re-queue, Remove, Clear All Completed).
   - **All Accounts** overview: KPI cards, group filter pills, **Check All Sessions**, **Run All Ready**, `maxConcurrentAccounts` parallel cap and queued draining.
8. **TikTok Library**:
   - Syncing published/scheduled/draft/private posts from TikTok Studio, **Load more**, searching/filtering, metrics, and local poster caching.
9. **CLI (`tiktok-up`) & Unattended Automation**:
   - Full command reference (`accounts`, `login`, `auth`, `cookies`, `upload`, `queue`, `doctor`, `init`).
   - `--dry-run`, `--json` NDJSON event schema, exit codes `0–6`.
   - Ready-to-paste examples for **cron** (macOS/Linux), **launchd** (macOS), and **Task Scheduler** (Windows), plus `account.lock` concurrency safety.
10. **Data Directory, Privacy & Backups**:
    - Exact paths per OS, `TIKTOK_UPLOADER_HOME`, what each file stores, `0600` permissions, and how to back up or migrate accounts to a new computer.

### 4.2 Quick-Reference Help & Troubleshooting File (`docs/HELP.md`)
Create `docs/HELP.md` optimized for fast lookups when something goes wrong or a user forgets a syntax/shortcut:
1. **Quick Reference Cheat Sheet**:
   - Desktop keyboard shortcuts table
   - Bulk schedule & CLI syntax cheat sheet (`start`, `every`, `jitter`, `window`)
   - Supported video extensions (`mp4`, `mov`, `avi`, `wmv`, `flv`, `webm`, `mkv`, `m4v`, `3gp`, `3g2`, `gif`)
   - CLI exit codes (`0–6`) and when each happens
2. **Troubleshooting Playbook (Symptom → Likely Cause → Step-by-Step Fix)**:
   - *"No Chrome, Edge or Brave found"*
   - *macOS says "TikTok Uploader is damaged" / Windows SmartScreen blocks launch*
   - *"Not signed in" / session expired / login redirect / Captcha challenge (exit code 3)*
   - *"Locked by CLI" or exit code 4 (including how stale locks self-heal)*
   - *"Slot is not schedulable" / calendar date disabled*
   - *Upload fails mid-form or hangs on processing (using failure screenshots + `tiktok-up doctor` + `selectors.ts`)*
   - *TikTok Library sync returns "Access Denied" or 0 videos*
   - *Captions missing sidecar text or hashtags not turning into links*
   - *Bulk Run skips accounts or sits in Queued*
3. **Frequently Asked Questions (FAQ)** — privacy/local-only cookies, parallel accounts, closing laptop lid (`powerSaveBlocker`), CLI + Desktop coexistence, TikTok Studio 30-day eligibility.

### 4.3 In-App Help Center & Contextual Help (`packages/desktop`)
- **Files:**
  - New: `packages/desktop/src/renderer/src/helpContent.ts` (typed sections, troubleshooting entries, shortcuts table — bundled offline, zero network calls, fully CSP-compliant)
  - New: `packages/desktop/src/renderer/src/components/HelpModal.tsx`
  - Update: `packages/desktop/src/renderer/src/components/Icons.tsx` (add `HelpCircleIcon`, `SparklesIcon`, `FolderOpenIcon`)
  - Update: `packages/desktop/src/renderer/src/App.tsx` / `Sidebar.tsx` (add **Help** button next to **Settings** in `.sidebar-footer`)
  - Update: `packages/desktop/src/main/index.ts` (add native application menu with **Help → Quick Help & Shortcuts**, **Help → Setup Wizard**, **Help → Open Data Folder**, **Help → User Guide (GitHub)**)
  - Update: `packages/desktop/src/main/ipc.ts` (`shell:open-external` allowlist: permit `https://github.com/smurfiez/tiktok-uploader/...` so "Open Full User Guide on GitHub" works securely without relaxing the domain allowlist!)
- **HelpModal Design (`size="lg"`):**
  - Top search input filtering across all help cards & troubleshooting items live.
  - 4 tabs:
    1. **Quick Start** — 5-step visual workflow (Add Account → Sign In → Drop Videos → Bulk Schedule → Run) + sidecar `.txt` caption tip + **"Run Setup Wizard"** button.
    2. **Scheduling & Rules** — 5-min grid, 20-min lead, 10 vs 30 days, jitter & quiet-window examples, Draft/Private rules, caption limits (150 / 2,200).
    3. **Troubleshooting** — Accordion/card list of the top 8 errors with direct action buttons where applicable (e.g., *"Open Settings → Browser Path"*, *"Open Data Folder"*, *"Copy Diagnostics"*).
    4. **Shortcuts & System Info** — Keyboard shortcuts table (OS-aware `Cmd` vs `Ctrl`) + live diagnostics panel (App version, OS, detected browser path, data directory with **Open Folder** & **Copy Path** buttons).
- **Contextual `?` Hints:**
  - Add compact `?` tooltip/link buttons inside `BulkModal` (explains `every`, `jitter`, `window` formats) and `AccountSettingsModal` (explains 10 vs 30 days and linked source folder) that open `HelpModal` directly to the relevant tab.

### 4.4 CLI Built-In Help & Docs Sync
- **Files:** `packages/cli/src/index.ts`, `README.md`, `docs/index.html`
- **Changes:**
  1. Add `.addHelpText('after', ...)` examples to `tiktok-up`, `upload`, `login`, `cookies`, `queue`, and `doctor` in `packages/cli/src/index.ts`, and support `parseCookieInput()` in `tiktok-up cookies import` (so CLI accepts JSON / header / `sessionid` / Netscape `.txt` just like Desktop, plus `--verify`).
  2. Update `README.md`:
     - Fix browser discovery order (`Chrome, Brave, Edge` per `159bba1`).
     - Link prominently to `docs/USER_GUIDE.md` and `docs/HELP.md` near the top.
  3. Update `docs/index.html`:
     - Fix browser discovery text (`Chrome, Brave, or Edge`) and add links to the User Guide & Troubleshooting docs in the header/quick-start section.

---

## IPC & Type Contract Summary (All Additions)

Keep `packages/core/src/types.ts`, `packages/desktop/src/main/ipc.ts`, `packages/desktop/src/preload/index.ts`, and `packages/desktop/src/preload/index.d.ts` synchronized:

| Layer | Addition | Signature / Purpose |
|---|---|---|
| `core/types.ts` | `Settings.onboardingCompleted?: boolean` | Persists wizard completion |
| `core/types.ts` | `AccountSummary.queued: boolean` | True when account is waiting in `pendingBatch` |
| `core/types.ts` | `VideoItem.hasSidecar?: boolean` | True when caption came from `<video>.txt` |
| `core/browser.ts` | `detectBrowsers(configuredPath?)` | Non-launching Chromium binary discovery |
| `core/videos.ts` | `defaultCaption(path)`, `inspectVideo(path)` | Unified sidecar → filename caption resolution |
| `IPC` | `videos:inspect` | `(paths: string[], options?: { recursive?: boolean }) => Promise<VideoItem[]>` |
| `IPC` | `system:diagnostics` | `() => Promise<{ appVersion: string; platform: string; dataDir: string; browser: BrowserDetectionResult }>` |
| `IPC` | `system:pick-browser` | `() => Promise<string | null>` |
| `IPC` | `system:open-data-dir` | `() => Promise<{ ok: boolean }>` |
| `IPC` | `menu:action` (main → renderer) | `'open-help' \| 'open-wizard' \| 'open-settings'` |

---

## Implementation Order & Verification Checklist

Execute phases sequentially (each phase should leave `typecheck` and `test` green):

1. **Phase 1 (Core Bugs & Performance):** `1.1` → `1.2` → `1.3` → `1.4` → `1.5`
2. **Phase 2 (Desktop Refactor & UX):** `2.1` → `2.2` → `2.3`
3. **Phase 3 (First-Time Setup Wizard):** `3.1` → `3.2` → `3.3`
4. **Phase 4 (Docs & In-App Help):** `4.1` → `4.2` → `4.3` → `4.4`

### Automated Verification (Run After Each Phase & Before Done)
```bash
npm run typecheck
npm test
npm run build:cli
npm run build -w @tiktok-uploader/desktop
```

### New Unit Tests to Add (`Vitest`)
- `packages/core/tests/schedule.test.ts`: `calendarSteps(m, m) === 0` for same month.
- `packages/core/tests/videos.test.ts`: `listVideos()` and `inspectVideo()` prefer `<video>.txt` sidecar, fall back to `filenameTitle()`, set `hasSidecar`, and accept `3gp`/`3g2`/`gif`.
- `packages/core/tests/browser-detect.test.ts`: `detectBrowsers()` honors `CHROME_PATH` > `configuredPath` > Chrome > Brave > Edge order without spawning a browser.
- `packages/core/tests/queue.test.ts`: missing/zero-byte video file fails pre-flight immediately without launching a browser; failure screenshot retention keeps newest 30 files.
- `packages/cli/tests/cli.test.ts`: `cookies import` auto-detects JSON/Netscape/`sessionid`; `upload --dry-run` falls back to `filenameTitle` and respects `--no-filename-caption`.

### Manual Smoke Checklist (`npm run dev:desktop`)
- [ ] **Fresh launch (`TIKTOK_UPLOADER_HOME=/tmp/tt-fresh npm run dev:desktop`)**: First-Time Wizard opens automatically → Step 1 detects installed Chrome/Brave/Edge → Step 2 creates account → Step 3 Sign In or Skip works → Step 4 saves defaults and lands in workspace.
- [ ] **Existing profile upgrade**: Launch with existing accounts and `onboardingCompleted` unset → wizard does NOT auto-open; still accessible via **Help → Run Setup Wizard**.
- [ ] **Same-month schedule**: Schedule a video 1 hour from now (same calendar month) → `pickDate()` selects the day without clicking Previous month.
- [ ] **Sidecar captions**: Add a folder containing `clip.mp4` + `clip.txt` via Add Videos, Add Folder, and drag-and-drop → caption pre-fills from `clip.txt` with `TXT` badge in all three paths.
- [ ] **Bulk row actions & schedule fix**: Select 3 rows → bulk-append hashtag & change visibility → test "Fix Invalid Schedules" on a past slot.
- [ ] **Queued account cancel**: With `maxConcurrentAccounts = 1` and 2 ready accounts, click **Run All Ready** → account #2 shows `Queued` + **Cancel** → clicking Cancel removes it cleanly.
- [ ] **In-app Help & Diagnostics**: Press `F1` / `Cmd+/` (or click **Help** in sidebar) → search `"captcha"` → verify Troubleshooting card appears → click **Open Data Folder** and verify Finder/Explorer opens `<dataDir>`.
- [ ] **Library repeat sync**: Sync TikTok Library twice → second sync skips already-cached covers and completes noticeably faster.
