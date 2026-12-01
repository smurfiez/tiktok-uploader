# Clip Uploader Site Rebrand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand the public site (`docs/index.html`, `guide.html`, `help.html`, `site.webmanifest`, `og-image.png`) from "TikTok Uploader" to "Clip Uploader" with a new lime palette, leaving the desktop app, CLI and repository untouched.

**Architecture:** The site is static HTML with one shared stylesheet and inline SVG/CSS mockups — no build step. The change is (1) a literal string swap in three pages plus the web manifest, (2) a token-level palette edit in `docs/styles.css`, and (3) two raster artefacts (favicons, social card) regenerated from a new lime SVG mark.

**Tech Stack:** Plain HTML/CSS/JS, `scripts/build-icons.mjs` (`playwright-core` + macOS `sips`/`iconutil`) for rasterisation.

**Spec:** `docs/superpowers/specs/2026-12-02-clip-uploader-rebrand-design.md`

## Global Constraints

- New name on the site is exactly `Clip Uploader`.
- Site brand accent is exactly `#c9f24d`; CTA background `#b6e039`, hover `#a8d42c`; danger stays red at `#ff5f63`.
- The desktop app is **not** touched: no changes under `packages/`, no edit to `assets/icon.svg`, `README.md`, `docs/PLAN.md`, `docs/USER_GUIDE.md`, `docs/HELP.md`.
- Descriptive mentions stay: "TikTok videos", "TikTok Studio", "TikTok Library", `tiktok-up` commands, `tiktok.com` links, and the `tiktok-uploader.smurfiez.com` canonical/OG URLs.
- The app is still called "TikTok Uploader" until it is renamed separately, so no page may name the installed `.app` bundle (it would be false).
- Copy style: no semicolons in CSS values beyond what is already there; keep existing indentation.

## Review Focus

1. **CTA legibility** — a primary button is lime and previously carried white text; white on `#c9f24d` is about 1.3:1 and effectively invisible. Pinned by the contrast check in Task 2.
2. **Errors still read as errors** — `.code-badge.bad` and `.copy-button[data-failed]` currently share the brand colour; after the swap they must be red, not lime. Pinned by the token check in Task 2.
3. **Shared links agree with the page** — `og:title`, `og:site_name`, `twitter:title` and JSON-LD `name`/`headline` are four separate fields per page; missing one shows the old name in Slack or search. Pinned by the grep gate in Task 4.
4. **The install command still runs** — the quarantine line must not point at a bundle that no longer matches what the download installs, and must not silently become a placeholder that fails. Pinned by the explicit placeholder + note in Task 1.
5. **The social card is not stale** — `og-image.png` is the largest rendering of the old name and has no generator; if it is skipped, every share still advertises "TikTok Uploader". Pinned by Task 3's before/after check.

---

### Task 1: Page copy and manifest

**Files:**
- Modify: `docs/index.html` (15 occurrences)
- Modify: `docs/guide.html` (20 occurrences)
- Modify: `docs/help.html` (16 occurrences)
- Modify: `docs/site.webmanifest:2-4`

**Interfaces:**
- Produces: the string `Clip Uploader` as the only product name on the site. Tasks 2–3 must not reintroduce the old one.

- [ ] **Step 1: Record the baseline**

Run: `grep -c 'TikTok Uploader' docs/index.html docs/guide.html docs/help.html docs/site.webmanifest`
Expected: `docs/index.html:15`, `docs/guide.html:20`, `docs/help.html:16`, `docs/site.webmanifest:2`.

- [ ] **Step 2: Replace the name on each page**

In `docs/index.html`, `docs/guide.html` and `docs/help.html`, replace every literal `TikTok Uploader` with `Clip Uploader`. Per page this covers `<title>`, `og:site_name`, `og:title`, `og:description`, `twitter:title`, `twitter:description`, the `og:image:alt` and `twitter:image:alt` text, the JSON-LD `name` / `headline` / `description`, the header `<span class="brand-name">`, the page `<h1>`, and the footer wordmark.

Leave untouched: "bulk upload and schedule TikTok videos", "TikTok Studio", "TikTok Library", "TikTok only permits scheduling on public or friends-only posts", `tiktok-up` examples, and the `tiktok-uploader.smurfiez.com` URLs.

- [ ] **Step 3: Rewrite the install passages so no page names the `.app` bundle**

The download currently installs an app called `TikTok Uploader.app`, which the site must no longer name. There are six places, and each needs both halves of the fix — the sentence and the command:

| File | Line | Current text |
|---|---|---|
| `docs/index.html` | 142 | JSON-LD FAQ `"text"` with the quarantine command |
| `docs/index.html` | 1145 | quickstart `<code id="code-qs-quarantine">` |
| `docs/index.html` | 1277 | prose near the quickstart |
| `docs/guide.html` | 253 | "drag **TikTok Uploader** into **Applications**" |
| `docs/guide.html` | 276 | `<code id="code-macos-quarantine">` |
| `docs/help.html` | 519 | troubleshooting list item |

Replace the prose with:

> The prebuilt `.dmg` and Setup `.exe` installers are unsigned. On macOS, drag the app into Applications, then right-click it and choose **Open**. If macOS still refuses, run the command below in Terminal, replacing `<the app>` with the name of the app you dragged in.

Replace every command block with:

```bash
xattr -dr com.apple.quarantine "/Applications/<the app>.app"
```

For `docs/guide.html:253`, the sentence becomes "drag the app into **Applications**." — no product name, because the bundle name is not the site's name.

- [ ] **Step 4: Update the web manifest**

In `docs/site.webmanifest`, set `"name": "Clip Uploader"`, `"short_name": "Clip Uploader"`, and the description to:

```json
"description": "Free, open-source desktop app and CLI to bulk upload and schedule short-form vertical video across multiple accounts."
```

The platform name is dropped here because a PWA install prompt is an identity field, not descriptive copy.

- [ ] **Step 5: Verify no page still carries the old name**

Run: `grep -rn 'TikTok Uploader\|TikTok Uploader.app' docs/*.html docs/site.webmanifest`
Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add docs/index.html docs/guide.html docs/help.html docs/site.webmanifest
git commit -m "docs(site): rename the product to Clip Uploader"
```

---

### Task 2: Palette, with danger and CTA split out

**Files:**
- Modify: `docs/styles.css:11-14` (tokens), `:238-246` (primary button), `:236-241` (mockup run button), `:628-629,714` (hardcoded cyan), plus every `var(--red)` / `var(--cyan)` reference

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: tokens `--brand`, `--brand-cta`, `--brand-cta-hover`, `--accent`, `--danger`. Task 3's SVG must use the same `#c9f24d`.

- [ ] **Step 1: Record the baseline**

Run: `grep -c 'var(--cyan)' docs/styles.css && grep -c 'var(--red)' docs/styles.css && grep -n 'fe2c55\|25f4ee\|37, 244, 238' docs/styles.css`
Expected: non-zero counts for both vars, and four literal TikTok values on lines 11–14, 628, 629, 714.

- [ ] **Step 2: Replace the token block**

In `:root` of `docs/styles.css`, replace lines 11–14 with:

```css
  --brand: #c9f24d;
  --brand-cta: #b6e039;
  --brand-cta-hover: #a8d42c;
  --accent: #c9f24d;
  --danger: #ff5f63;
```

- [ ] **Step 3: Rename every reference**

Run: `sed -i '' 's/var(--red-cta-hover)/var(--brand-cta-hover)/g; s/var(--red-cta)/var(--brand-cta)/g; s/var(--cyan)/var(--accent)/g' docs/styles.css`

Then handle the bare `--red` references by hand, because two of them are error states, not brand:

- `.cap-icon-red { color: var(--red) }` → `var(--brand)`
- `.hero-glow-red { background: var(--red) }` → `var(--brand)`
- `.code-badge.bad { color: var(--red) }` → `var(--danger)`
- `.copy-button[data-failed] { color: var(--red); border-color: var(--red) }` → `var(--danger)` for both

Run `grep -n 'var(--red)' docs/styles.css` afterwards; expected: no output.

- [ ] **Step 4: Replace the three hardcoded cyan values**

`docs/styles.css:628-629,714` use `rgba(37, 244, 238, …)`. Change each to the lime equivalent with the same alpha: `rgba(201, 242, 77, 0.12)`, `rgba(201, 242, 77, 0.3)`, `rgba(201, 242, 77, 0.12)`.

- [ ] **Step 5: Fix the CTA text colour**

A lime fill needs dark text. In `.btn-primary` and `.mockup-run`, change `color: #ffffff` to `color: var(--bg)`.

- [ ] **Step 6: Verify contrast and that no pink or cyan survives**

Run:

```bash
node -e '
const lum = (h) => { const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2] }
const a=lum("#c9f24d"), b=lum("#111014");
console.log("lime on bg:", ((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)).toFixed(1)+":1")'
grep -n 'fe2c55\|25f4ee\|37, 244, 238\|var(--red)\|var(--cyan)' docs/styles.css
```

Expected: `lime on bg: 14.4:1` (anything ≥ 12 is fine), and the grep prints nothing.

- [ ] **Step 7: Commit**

```bash
git add docs/styles.css
git commit -m "docs(site): replace the TikTok palette with a lime accent"
```

---

### Task 3: Site mark, favicons and social card

**Files:**
- Modify: `docs/icon.svg` (full replacement)
- Modify: `scripts/build-icons.mjs` (docs outputs render from the site mark)
- Create: `scripts/og-image.html`
- Regenerate: `docs/favicon-32.png`, `docs/apple-touch-icon.png`, `docs/og-image.png`

**Interfaces:**
- Consumes: `#c9f24d` from Task 2.
- Produces: `scripts/og-image.html` as the regenerable source of `docs/og-image.png`.

- [ ] **Step 1: Replace `docs/icon.svg` with the single-glyph lime mark**

The current mark is one upload glyph drawn three times with cyan offset up-left and pink offset down-right; that chromatic-offset construction is the TikTok resemblance. Draw it once.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="tile-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1c1b26" />
      <stop offset="100%" stop-color="#0d0c11" />
    </linearGradient>
    <radialGradient id="glow-lime" cx="0.82" cy="0.84" r="0.62">
      <stop offset="0%" stop-color="#c9f24d" stop-opacity="0.20" />
      <stop offset="100%" stop-color="#c9f24d" stop-opacity="0" />
    </radialGradient>
    <clipPath id="tile-clip">
      <rect x="64" y="64" width="896" height="896" rx="200" />
    </clipPath>
    <g id="emblem" fill="none" stroke-width="76" stroke-linecap="round" stroke-linejoin="round">
      <path d="M 340 456 L 512 276 L 684 456" />
      <path d="M 512 288 L 512 604" />
      <path d="M 288 612 L 288 684 Q 288 740 344 740 L 680 740 Q 736 740 736 684 L 736 612" />
    </g>
  </defs>

  <g clip-path="url(#tile-clip)">
    <rect x="64" y="64" width="896" height="896" rx="200" fill="url(#tile-bg)" />
    <rect x="64" y="64" width="896" height="896" rx="200" fill="url(#glow-lime)" />
    <use href="#emblem" stroke="#ffffff" />
  </g>

  <rect
    x="66"
    y="66"
    width="892"
    height="892"
    rx="198"
    fill="none"
    stroke="#ffffff"
    stroke-opacity="0.1"
    stroke-width="4"
  />
</svg>
```

Do **not** edit `assets/icon.svg` — that is the app's icon and it stays as-is.

- [ ] **Step 2: Point the docs outputs at the site mark**

`scripts/build-icons.mjs` currently does `copyFileSync(svgPath, join(docsDir, 'icon.svg'))`, which would overwrite the lime site mark with the app's cyan/pink one on the next run. Change it so each surface sources its own file: keep `const svgPath = join(root, 'assets', 'icon.svg')` for `packages/desktop/build/`, add `const docsSvgPath = join(docsDir, 'icon.svg')`, delete the `copyFileSync` line, and render the two docs favicons from `docsSvgPath` instead of `masterPng`:

```js
  const docsSvg = readFileSync(docsSvgPath, 'utf8')
  const docsMaster = join(docsDir, '.icon-master.png')
  await renderSvgToPng(docsSvg, docsMaster, 1024)
  sipsResize(docsMaster, join(docsDir, 'favicon-32.png'), 32)
  sipsResize(docsMaster, join(docsDir, 'apple-touch-icon.png'), 180)
```

Delete `docsMaster` after the resizes so it does not ship.

- [ ] **Step 3: Rebuild the favicons**

Run: `node scripts/build-icons.mjs`
Expected: prints `Generated icons in packages/desktop/build/ and docs/`; `docs/favicon-32.png` and `docs/apple-touch-icon.png` are rewritten, `docs/icon.svg` is left byte-identical, and no `.icon-master.png` remains.

Run: `git status --porcelain docs && ls docs/.icon-master.png`
Expected: only the two PNGs and any later-task files are modified; `ls` reports no such file.

- [ ] **Step 4: Create the social card source**

`docs/og-image.png` is 1200×630 and has no generator, so it holds the old name in the largest type on the site. Create `scripts/og-image.html` reproducing that layout with the new copy and palette. Open `docs/og-image.png` as the layout reference; the copy is fixed as:

- Logo: inline `docs/icon.svg` at 56px, then wordmark **Clip Uploader**, then pill **v2.0 · MIT**
- Headline (two lines): **Bulk upload & schedule<br>TikTok videos.**
- Subline: **Free, open-source Desktop App & CLI · Multi-Account · Local-First · macOS, Windows & Linux**
- Three pills: **No API Keys**, **Smart 5-Min Grid**, **Your Own Browser**
- Right-hand card: the queue mockup — account `Brand Main`, `Signed in` pill, lime `Run (4)` button, three rows `01_hook_reveal.mp4` / `02_workflow_clip.mp4` / `03_tips_cut.mov` with the same statuses and times as the current image, and a footer log line in lime
- Bottom-left: `tiktok-uploader.smurfiez.com` (the domain is unchanged)

Sizing: `body` is exactly `1200px × 630px`, `overflow: hidden`, background `#111014`, and the same IBM Plex Sans / JetBrains Mono font stacks as `docs/styles.css`.

- [ ] **Step 5: Render it**

Extend `scripts/build-icons.mjs` `main()` with a card render, reusing `renderSvgToPng`'s browser launch but with the card's viewport:

```js
  const card = await chromium.launch({ ...findBrowser(), headless: true })
  try {
    const page = await card.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })
    await page.goto('file://' + join(root, 'scripts', 'og-image.html'))
    await page.screenshot({ path: join(docsDir, 'og-image.png') })
  } finally {
    await card.close()
  }
```

Run: `node scripts/build-icons.mjs`
Expected: `docs/og-image.png` rewritten at 2400×1260 (2× for retina).

- [ ] **Step 6: Verify the card carries only the new identity**

Run: `file docs/og-image.png`
Expected: `PNG image data, 2400 x 1260`.

Then open `docs/og-image.png` and confirm: no "TikTok Uploader" text, no cyan or pink, the wordmark reads **Clip Uploader**, and the `Run (4)` button is lime with dark text.

- [ ] **Step 7: Commit**

```bash
git add docs/icon.svg docs/favicon-32.png docs/apple-touch-icon.png docs/og-image.png \
  scripts/build-icons.mjs scripts/og-image.html
git commit -m "docs(site): lime mark, favicons and social card"
```

---

### Task 4: Final gate

**Files:** none — verification only.

- [ ] **Step 1: No old name anywhere on the site**

Run: `grep -rn 'TikTok Uploader' docs/*.html docs/site.webmanifest docs/styles.css docs/icon.svg docs/app.js`
Expected: no output.

- [ ] **Step 2: No TikTok brand colour anywhere on the site**

Run: `grep -rni 'fe2c55\|25f4ee\|254, 44, 85\|37, 244, 238\|d91b44\|c4163c' docs/styles.css docs/*.html docs/icon.svg`
Expected: no output.

- [ ] **Step 3: Descriptive use survived**

Run: `grep -c 'TikTok' docs/index.html docs/guide.html docs/help.html`
Expected: non-zero on all three — the platform is still named where the copy explains what it does. A zero here means the swap went too far.

- [ ] **Step 4: Look at it**

Run: `python3 -m http.server 8080 --directory docs`
Then open `http://localhost:8080/index.html`, `/guide.html`, `/help.html` and check: the header wordmark reads Clip Uploader, primary buttons are lime with readable dark text, error states (a failed copy button, a "bad" code badge) are red, the tab favicon is lime, and the mockup window shows the new name.

- [ ] **Step 5: Confirm the app is untouched**

Run: `git diff --stat HEAD~3 -- packages/ assets/ README.md`
Expected: no output. Any change under `packages/` or `assets/` means the task overreached.

- [ ] **Step 6: Commit any final copy fixes**

```bash
git add -A docs
git commit -m "docs(site): tidy rebrand copy"
```

---

## Self-Review

**Spec coverage:** the spec's name and metadata goals map to Task 1; palette including the danger split to Task 2; the mark and its generated sizes to Task 3 (the site's share of it — `assets/icon.svg` and the desktop tokens are out of scope now); the social card, which the spec left to the builder, is settled here as `scripts/og-image.html` rendering a regenerable 2× card. The spec's non-goals for the CLI, scope, domain and data dir are restated in Global Constraints.

**Step scan:** every step names a file, a literal value, a command, or an expected result. No "handle edge cases" or "verify it looks right" without a named check.

**Type consistency:** `--brand`, `--brand-cta`, `--brand-cta-hover`, `--accent`, `--danger` are introduced once in Task 2 Step 2 and are the only tokens referenced afterwards; Task 2 Step 3's `sed` runs before the manual `--red` fixes, and the follow-up grep proves no stale name remains.

**Review focus:** CTA legibility (Task 2 Step 6), error/brand separation (Task 2 Step 3 + Step 6 grep), shared-link agreement (Task 4 Step 1), install-command validity (Task 1 Step 3's explicit placeholder + note), social card freshness (Task 3 Steps 5–6).
