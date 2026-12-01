# Clip Uploader site rebrand — design

## Intent

Take TikTok's name and brand treatment out of the **public site** — the three
docs pages, the web manifest, the site icon and the social card — while leaving
the desktop app, the CLI and the repository exactly as they are.

The exposure is concentrated in the *mark*, not in describing the service posts
go to. "Uploads to TikTok" is nominative use: it is what every legitimate
third-party tool says, and it is the phrase people search for. Stripping it
would trade a small risk for a real SEO and clarity loss, so it stays.

The app is renamed separately, later. Until then the site must not name the
installed `.app` bundle, because the bundle still carries the old name and a
command that points at the new one would simply fail.

## Goals

- No "TikTok" in the site's own identity: `<title>`, OG/Twitter tags, JSON-LD,
  header wordmark, footer, web manifest, social card, icon.
- The site's palette and mark stop resembling TikTok's.
- Nothing in the site copy becomes false while the app keeps its old name.

## Non-goals

- The desktop app: no change to `packages/`, `assets/icon.svg`, `productName`,
  `appId`, window title, the app's `styles.css` tokens or the sidebar emblem.
- `tiktok-up`, `@tiktok-uploader/*`, the repo, the domain
  `tiktok-uploader.smurfiez.com`, `TIKTOK_UPLOADER_HOME`, the data dir literal
  `'tiktok-uploader'` in `paths.ts`.
- Non-site docs: `README.md`, `docs/USER_GUIDE.md`, `docs/HELP.md`,
  `docs/PLAN.md`, `docs/handoff.md` keep the current name.
- Descriptive mentions: "TikTok videos", "TikTok Studio", "TikTok Library",
  `tiktok-up` examples, `tiktok.com` links.

## Anti-goals

- **A name that sounds like TikTok** (`Tok*`, `Tick*`, `Tokkit`). Phonetic
  resemblance is the confusion test; it is the riskiest option, not the safest.
- A site that renames itself but leaves a dead install command behind.
- Removing the word "TikTok" from the copy that explains what the tool does.

## The name

**Clip Uploader.** Chosen by the owner: descriptive, unregistrable, no
confusion with anyone's mark.

| Site field | From | To |
|---|---|---|
| `<title>`, `og:title`, `twitter:title`, `<h1>` | TikTok Uploader … | Clip Uploader … |
| `og:site_name`, JSON-LD `name`, wordmark, footer | TikTok Uploader | Clip Uploader |
| `site.webmanifest` name / short_name | TikTok Uploader | Clip Uploader |
| manifest description | …schedule TikTok videos… | …schedule short-form vertical video… |

The manifest description drops the platform name because a PWA install prompt
is an identity field, not descriptive copy.

## Constraints found while reading the site

1. **Brand and danger share a hue.** `--red: #fe2c55` drives the hero glow and
   the capability icons *and* `.code-badge.bad` / `.copy-button[data-failed]`.
   Swapping the token alone turns error states lime, i.e. unreadable as errors.
   Danger gets its own token first.
2. **The primary CTA is white on the brand colour.** `.btn-primary` and
   `.mockup-run` set `color: #ffffff` over `--red-cta`. White on `#c9f24d` is
   about 1.3:1 — invisible. CTA text must flip to the page background.
3. **The icon's resemblance is compositional, not chromatic.** `docs/icon.svg`
   draws one upload glyph three times with cyan offset up-left and pink offset
   down-right. The chromatic-aberration gag *is* the look; recolouring it keeps
   it.
4. **`build-icons.mjs` owns both surfaces.** It copies `assets/icon.svg` over
   `docs/icon.svg` and rasterises the docs favicons from the *app* master, so a
   site-only mark would be overwritten on the next build. Each surface must
   source its own file.
5. **The social card has no generator.** `docs/og-image.png` is a hand-made
   1200×630 PNG showing the old name in the largest type on the site. Nothing
   regenerates it, so it needs a source file of its own or it stays stale.
6. **Identity is four fields per page** — `<title>`, OG, Twitter, JSON-LD —
   plus the visible wordmark. Missing one shows the old name in shared links.

## Approaches considered

1. **Coined name** (Stagger, Clipstack, Verta) — brand equity and memorability,
   but a descriptive word is a weak mark anyway, and each needs explaining once.
   Stagger tested best on feel; not chosen.
2. **Descriptive name — chosen.** Clip Uploader.
3. **Keep the name, change only the mark and palette** — cheapest, but leaves
   the actual trademark in place. Rejected.

## Palette

Lime, so the site shares no hue with TikTok or with its own status colours.

| Token | Was | Now |
|---|---|---|
| `--brand` | `--red: #fe2c55` | `#c9f24d` |
| `--brand-cta` | `--red-cta: #d91b44` | `#b6e039` |
| `--brand-cta-hover` | `--red-cta-hover: #c4163c` | `#a8d42c` |
| `--accent` | `--cyan: #25f4ee` | `#c9f24d` |
| `--danger` | (shared `--red`) | `#ff5f63` |

`--green` and `--amber` are untouched. The hero keeps two corner glows, now both
lime — the light stays, the two-hue signature goes.

## The mark

Same dark tile and 200px radius; the emblem drawn **once** in white, with a
single lime glow in the lower-right corner. No offset duplicates, no second
hue. Favicons are rasterised from this SVG; `assets/icon.svg` is not touched.

## Files touched

- `docs/index.html`, `docs/guide.html`, `docs/help.html`
- `docs/site.webmanifest`
- `docs/styles.css`
- `docs/icon.svg`, `docs/favicon-32.png`, `docs/apple-touch-icon.png`,
  `docs/og-image.png`
- `scripts/build-icons.mjs` (per-surface source)
- `scripts/og-image.html` (new, the social card's source)

## Left to the builder

- The exact social-card layout: reproduce the current PNG's composition, but
  the spacing and the mockup card are the implementer's call.
- Whether the two hero glows should differ in alpha now that both are lime.
