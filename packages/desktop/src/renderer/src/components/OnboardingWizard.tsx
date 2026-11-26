import { useCallback, useEffect, useState } from 'react'
import type { AccountColor, AccountSummary, Settings, ThemeMode, Visibility } from '@tiktok-uploader/core'
import { VISIBILITIES, errText } from '../utils'
import { AlertIcon, CheckIcon, CookieIcon, LogInIcon, MonitorIcon, MoonIcon, SunIcon } from './Icons'
import { ImportCookiesModal } from './ImportCookiesModal'
import { Modal } from './Modal'
import { ToggleSwitch } from './ToggleSwitch'

type Diagnostics = Awaited<ReturnType<typeof window.api.system.diagnostics>>
export type WizardFinish = 'videos' | 'folder' | 'workspace'

const STEPS = ['Browser', 'Account', 'Sign In', 'Defaults']
const COLORS: AccountColor[] = ['red', 'teal', 'blue', 'amber', 'purple', 'green']
const THEMES: { value: ThemeMode; label: string; icon: typeof SunIcon }[] = [
  { value: 'system', label: 'System', icon: MonitorIcon },
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon }
]

export interface OnboardingWizardProps {
  settings: Settings
  accounts: AccountSummary[]
  onSettings: (next: Settings) => void
  /** Refreshes the app's account list and selects the account the wizard touched. */
  onAccount: (account: AccountSummary) => void
  /** Esc, × or Skip setup: App persists `onboardingCompleted` and toasts. */
  onClose: () => void
  /** Settings are already saved when this runs; App closes and runs `action`. */
  onFinish: (action: WizardFinish) => void
}

export function OnboardingWizard({
  settings,
  accounts,
  onSettings,
  onAccount,
  onClose,
  onFinish
}: OnboardingWizardProps) {
  // Re-running the wizard edits the current account instead of creating a second one.
  const seeded = accounts.find((account) => account.id === settings.defaultAccount) ?? accounts[0] ?? null
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null)
  const [checking, setChecking] = useState(true)
  const [checkFailed, setCheckFailed] = useState(false)
  const [picking, setPicking] = useState(false)
  const [label, setLabel] = useState(seeded?.label ?? '')
  const [color, setColor] = useState<AccountColor | null>(seeded?.color ?? null)
  const [folder, setFolder] = useState(seeded?.sourceFolder ?? '')
  const [account, setAccount] = useState<AccountSummary | null>(seeded)
  const [signingIn, setSigningIn] = useState(false)
  const [signedIn, setSignedIn] = useState(seeded?.signedIn ?? false)
  const [importOpen, setImportOpen] = useState(false)
  const [maxDays, setMaxDays] = useState(settings.maxScheduleDays)
  const [visibility, setVisibility] = useState<Visibility>(settings.visibility)
  const [aiLabel, setAiLabel] = useState(settings.aiLabel)
  const [headless, setHeadless] = useState(settings.headless)

  const checkBrowser = useCallback(async (path?: string) => {
    setChecking(true)
    try {
      setDiagnostics(await window.api.system.diagnostics(path))
      setCheckFailed(false)
    } catch {
      setDiagnostics(null)
      setCheckFailed(true)
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    void checkBrowser(settings.browserPath.trim() || undefined)
  }, [checkBrowser, settings.browserPath])

  const selected = diagnostics?.browser.selected ?? null
  const browserMissing = Boolean(diagnostics && !selected)

  async function browse() {
    setPicking(true)
    setError(null)
    try {
      const picked = await window.api.system.pickBrowser()
      if (!picked) return
      onSettings(await window.api.settings.set({ browserPath: picked }))
    } catch (e) {
      setError(errText(e))
    } finally {
      setPicking(false)
    }
  }

  async function pickTheme(next: ThemeMode) {
    try {
      onSettings(await window.api.settings.set({ theme: next }))
    } catch (e) {
      setError(errText(e))
    }
  }

  async function pickFolder() {
    setPicking(true)
    setError(null)
    try {
      const picked = await window.api.videos.pickFolder()
      if (picked) setFolder(picked)
    } catch (e) {
      setError(errText(e))
    } finally {
      setPicking(false)
    }
  }

  /** Creates the first account once; later passes update it so Back cannot duplicate it. */
  async function saveAccount(): Promise<boolean> {
    const name = label.trim()
    if (!name) return false
    setBusy(true)
    setError(null)
    try {
      const patch = { label: name, color, sourceFolder: folder.trim() || null }
      // Remember the account as soon as it exists, so a failed update retries it
      // instead of creating a second one.
      let created = account
      if (!created) {
        created = await window.api.accounts.add({ label: name })
        // The CLI and the app both follow `defaultAccount`: point it at the
        // account the user just made. A re-run keeps the existing selection.
        onSettings(await window.api.settings.set({ defaultAccount: created.id }))
      }
      setAccount(created)
      const next = await window.api.accounts.update({ id: created.id, patch })
      setAccount(next)
      onAccount(next)
      return true
    } catch (e) {
      setError(errText(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function next() {
    setError(null)
    if (step === 1 && !(await saveAccount())) return
    if (step < STEPS.length - 1) setStep(step + 1)
  }

  async function signIn() {
    if (!account) return
    setSigningIn(true)
    setError(null)
    try {
      const result = await window.api.auth.login(account.id)
      setSignedIn(result.ok)
      if (result.ok) onAccount({ ...account, signedIn: true })
      else setError(result.message)
    } catch (e) {
      setError(errText(e))
    } finally {
      setSigningIn(false)
    }
  }

  async function finish(action: WizardFinish) {
    setBusy(true)
    setError(null)
    try {
      const next = await window.api.settings.set({
        maxScheduleDays: maxDays,
        visibility,
        aiLabel,
        headless,
        onboardingCompleted: true
      })
      onSettings(next)
      onFinish(action)
    } catch (e) {
      setError(errText(e))
      setBusy(false)
    }
  }

  // Esc reaches every open Modal; while cookies import on top, only close that one.
  // The same condition as the render, so a mismatch can never trap the wizard.
  function close() {
    if (!(importOpen && account)) onClose()
  }

  const back = (
    <button type="button" className="btn ghost" onClick={() => setStep(step - 1)} disabled={busy}>
      Back
    </button>
  )
  const skip = (
    <button type="button" className="text-link" onClick={onClose} disabled={busy}>
      Skip setup
    </button>
  )

  let body
  if (step === 0) {
    body = (
      <>
        <p>
          TikTok Uploader drives your own Chrome, Brave or Edge locally, so your TikTok session looks like a
          normal login. There are no API keys and nothing is sent to a cloud.
        </p>
        <div className="wizard-card">
          <span className="field-label">Browser</span>
          {checking ? (
            <span className="status-line">Checking…</span>
          ) : selected ? (
            <>
              <span className="status-line ok">Detected: {selected.name}</span>
              <span className="data-path" title={selected.path}>
                {selected.path}
              </span>
            </>
          ) : checkFailed ? (
            <>
              <span className="status-line warn">Could not check for a browser</span>
              <div className="field-row">
                <button type="button" className="btn" onClick={() => void checkBrowser()} disabled={checking}>
                  Re-check
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="status-line warn">No browser found</span>
              <p className="hint">Install Chrome, or point the app at a browser you already have.</p>
              <div className="field-row">
                <button
                  type="button"
                  className="btn"
                  onClick={() => void window.api.openExternal('https://www.google.com/chrome/')}
                >
                  Get Chrome
                </button>
                <button type="button" className="btn" onClick={() => void browse()} disabled={picking}>
                  {picking ? 'Picking…' : 'Browse…'}
                </button>
                <button type="button" className="btn ghost" onClick={() => void checkBrowser()} disabled={checking}>
                  Re-check
                </button>
              </div>
            </>
          )}
        </div>
        <div className="field">
          <span className="field-label">Appearance</span>
          <div className="segmented" role="group" aria-label="Theme">
            {THEMES.map(({ value, label: name, icon: Icon }) => (
              <button
                key={value}
                type="button"
                className={settings.theme === value || (!settings.theme && value === 'system') ? 'active' : undefined}
                aria-pressed={settings.theme === value || (!settings.theme && value === 'system')}
                onClick={() => void pickTheme(value)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </div>
        </div>
      </>
    )
  } else if (step === 1) {
    body = (
      <>
        <p>Each account gets its own browser profile, cookies and upload queue.</p>
        <div className="field">
          <label className="field-label" htmlFor="wizard-label">
            Account name
          </label>
          <input
            id="wizard-label"
            type="text"
            value={label}
            placeholder="Brand Main"
            autoFocus
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <div className="field">
          <span className="field-label">Color accent (optional)</span>
          <div className="color-swatches">
            <button
              type="button"
              className={`color-swatch none${color === null ? ' active' : ''}`}
              aria-pressed={color === null}
              title="None"
              aria-label="No color"
              onClick={() => setColor(null)}
            />
            {COLORS.map((name) => (
              <button
                key={name}
                type="button"
                className={`color-swatch ${name}${color === name ? ' active' : ''}`}
                aria-pressed={color === name}
                title={name}
                aria-label={name}
                onClick={() => setColor(name)}
              />
            ))}
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="wizard-folder">
            Linked source folder (optional)
          </label>
          <div className="field-row">
            <input
              id="wizard-folder"
              type="text"
              value={folder}
              readOnly
              placeholder="No folder linked"
              title={folder || undefined}
            />
            <button type="button" className="btn" onClick={() => void pickFolder()} disabled={picking}>
              {picking ? 'Picking…' : 'Browse'}
            </button>
            <button type="button" className="btn ghost" disabled={!folder} onClick={() => setFolder('')}>
              Clear
            </button>
          </div>
          <p className="hint">Link a folder to scan new videos in one click.</p>
        </div>
      </>
    )
  } else if (step === 2) {
    body = (
      <>
        <p>Pick one way to connect the account. You can switch later in Settings or the sidebar.</p>
        {browserMissing ? (
          <div className="alert warn" role="status">
            <AlertIcon />
            No browser detected — install Chrome or choose one in step 1 first. You can still try: the app
            will tell you if the browser is missing.
          </div>
        ) : null}
        <div className="wizard-cards">
          <div className="wizard-card">
            <span className="field-label">
              Sign In with Browser <span className="badge ok">Recommended</span>
            </span>
            <p className="hint">
              Opens a browser window where you sign in to TikTok once. The session is saved to this account's
              local profile.
            </p>
            {signedIn ? (
              <span className="status-line ok">
                <CheckIcon size={12} /> Signed in
              </span>
            ) : (
              <button
                type="button"
                className="btn primary"
                onClick={() => void signIn()}
                disabled={!account || signingIn}
              >
                {signingIn ? 'Waiting…' : (
                  <>
                    <LogInIcon /> Sign In
                  </>
                )}
              </button>
            )}
            {signingIn ? (
              <p className="hint">Finish signing in to TikTok in the browser window that opened.</p>
            ) : null}
          </div>
          <div className="wizard-card">
            <span className="field-label">Import Chrome Cookies</span>
            <p className="hint">
              Already signed in to TikTok in Chrome? Paste the sessionid cookie, a JSON export or a Netscape
              .txt file.
            </p>
            <button type="button" className="btn" onClick={() => setImportOpen(true)} disabled={!account}>
              <CookieIcon /> Import Cookies
            </button>
          </div>
        </div>
        <span>
          <button type="button" className="text-link" onClick={() => setStep(3)}>
            Skip for now
          </button>{' '}
          — stage videos first and sign in later.
        </span>
      </>
    )
  } else {
    body = (
      <>
        <p>These are the defaults for new videos. You can change them per account at any time.</p>
        <div className="field">
          <span className="field-label">Schedule horizon</span>
          <div className="option-pills" role="group" aria-label="Schedule horizon">
            <button
              type="button"
              className="option-pill"
              aria-pressed={maxDays === 10}
              onClick={() => setMaxDays(10)}
            >
              10 days — Standard
            </button>
            <button
              type="button"
              className="option-pill"
              aria-pressed={maxDays === 30}
              onClick={() => setMaxDays(30)}
            >
              30 days — TikTok Studio
            </button>
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="wizard-visibility">
            Default visibility
          </label>
          <select
            id="wizard-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as Visibility)}
          >
            {VISIBILITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="field-label">Default AI-generated label</span>
          <ToggleSwitch checked={aiLabel} onChange={setAiLabel} label="Default AI-generated label" />
        </div>
        <div className="field">
          <span className="field-label">Upload mode</span>
          <div className="field-row">
            <ToggleSwitch checked={headless} onChange={setHeadless} label="Headless in background" />
            <span className="hint">
              {headless ? 'Headless in background' : 'Show the browser while uploading'}
            </span>
          </div>
        </div>
      </>
    )
  }

  const footer =
    step === STEPS.length - 1 ? (
      <>
        {back}
        {skip}
        <span className="spacer" />
        <button type="button" className="btn ghost" onClick={() => void finish('folder')} disabled={busy}>
          Add Folder
        </button>
        <button type="button" className="btn primary" onClick={() => void finish('videos')} disabled={busy}>
          Add First Videos
        </button>
        <button type="button" className="btn" onClick={() => void finish('workspace')} disabled={busy}>
          Go to Workspace
        </button>
      </>
    ) : (
      <>
        {step > 0 ? back : null}
        {skip}
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => void next()}
          disabled={busy || (step === 1 && !label.trim())}
        >
          {busy ? 'Saving…' : 'Continue'}
        </button>
      </>
    )

  return (
    <>
      <Modal
        title="Set up TikTok Uploader"
        subtitle={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}`}
        size="lg"
        onClose={close}
        footer={footer}
      >
        <ol className="wizard-steps">
          {STEPS.map((name, index) => (
            <li
              key={name}
              className={index === step ? 'active' : index < step ? 'done' : undefined}
              aria-current={index === step ? 'step' : undefined}
            >
              <span className="wizard-step-index">{index < step ? <CheckIcon /> : index + 1}</span>
              {name}
            </li>
          ))}
        </ol>
        {body}
        {error ? <div className="alert error">{error}</div> : null}
      </Modal>
      {importOpen && account ? (
        <ImportCookiesModal
          account={account}
          onClose={() => setImportOpen(false)}
          onImported={(result) => {
            if (result.signedIn) {
              setSignedIn(true)
              onAccount({ ...account, signedIn: true })
            }
          }}
        />
      ) : null}
    </>
  )
}
