import { useEffect, useRef, useState } from 'react'
import type { Settings, ThemeMode, Visibility } from '@tiktok-uploader/core'
import { VISIBILITIES, errText } from '../utils'
import { MonitorIcon, MoonIcon, SunIcon } from './Icons'
import { Modal } from './Modal'
import { ToggleSwitch } from './ToggleSwitch'

type Diagnostics = Awaited<ReturnType<typeof window.api.system.diagnostics>>

const THEMES: { value: ThemeMode; label: string; icon: typeof SunIcon }[] = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
  { value: 'system', label: 'System', icon: MonitorIcon }
]

export interface SettingsModalProps {
  settings: Settings
  onClose: () => void
  onSaved: (next: Settings) => void
  onRunWizard: () => void
}

export function SettingsModal({ settings, onClose, onSaved, onRunWizard }: SettingsModalProps) {
  const [theme, setTheme] = useState<ThemeMode>(settings.theme ?? 'system')
  const [headless, setHeadless] = useState(settings.headless)
  const [browserPath, setBrowserPath] = useState(settings.browserPath)
  const [maxDays, setMaxDays] = useState(settings.maxScheduleDays)
  const [visibility, setVisibility] = useState<Visibility>(settings.visibility)
  const [aiLabel, setAiLabel] = useState(settings.aiLabel)
  const [recursiveFolder, setRecursiveFolder] = useState(settings.recursiveFolder ?? false)
  const [maxConcurrent, setMaxConcurrent] = useState(settings.maxConcurrentAccounts ?? 2)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null)
  const diagnosticsSeq = useRef(0)

  // Debounced: typing a path must not stat every prefix, and a slow response to
  // an earlier edit must not overwrite the latest one.
  useEffect(() => {
    const seq = ++diagnosticsSeq.current
    const timer = window.setTimeout(() => {
      void window.api.system.diagnostics(browserPath.trim() || undefined)
        .then((next) => {
          if (seq === diagnosticsSeq.current) setDiagnostics(next)
        })
        .catch(() => {
          if (seq === diagnosticsSeq.current) setDiagnostics(null)
        })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [browserPath])

  async function browse() {
    setPicking(true)
    setError(null)
    try {
      const picked = await window.api.system.pickBrowser()
      if (!picked) return
      setBrowserPath(picked)
    } catch (e) {
      setError(errText(e))
    } finally {
      setPicking(false)
    }
  }

  async function openDataDir() {
    try {
      const result = await window.api.system.openDataDir()
      if (!result.ok) setError('Could not open the data folder')
    } catch (e) {
      setError(errText(e))
    }
  }

  const configured = browserPath.trim()
  const selected = diagnostics?.browser.selected ?? null
  // CHROME_PATH can outrank settings, so a valid configured path may not be selected.
  const configuredFound = Boolean(diagnostics?.browser.found.some((browser) => browser.source === 'settings'))

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const patch: Partial<Settings> = {
        theme,
        headless,
        browserPath: browserPath.trim(),
        maxScheduleDays: maxDays,
        visibility,
        aiLabel,
        recursiveFolder,
        maxConcurrentAccounts: maxConcurrent
      }
      onSaved(await window.api.settings.set(patch))
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Settings"
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={() => void save()} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="field">
        <span className="field-label">Appearance</span>
        <div className="segmented" role="group" aria-label="Theme">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              className={theme === value ? 'active' : undefined}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">Run headless</span>
        <ToggleSwitch checked={headless} onChange={setHeadless} label="Run headless" />
      </div>

      <div className="field">
        <label className="field-label" htmlFor="set-browser">
          Browser path
        </label>
        <div className="field-row">
          <input
            id="set-browser"
            type="text"
            value={browserPath}
            placeholder="Auto-detect Chrome / Edge / Brave"
            onChange={(e) => setBrowserPath(e.target.value)}
          />
          <button type="button" className="btn" onClick={() => void browse()} disabled={picking}>
            {picking ? 'Picking…' : 'Browse…'}
          </button>
        </div>
        {diagnostics ? (
          <div className="browser-status">
            {selected ? (
              <span className="status-line ok" title={selected.path}>
                Detected: {selected.name}
              </span>
            ) : (
              <span className="status-line warn">No browser detected</span>
            )}
            {configured && !configuredFound ? (
              <span className="status-line warn">Configured browser not found: {configured}</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="field">
        <span className="field-label">Data folder</span>
        <div className="field-row">
          <button type="button" className="btn" onClick={() => void openDataDir()}>
            Open Data Folder
          </button>
          {diagnostics ? (
            <span className="data-path" title={diagnostics.dataDir}>
              {diagnostics.dataDir}
            </span>
          ) : null}
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="set-days">
          Schedule horizon
        </label>
        <select id="set-days" value={maxDays} onChange={(e) => setMaxDays(Number(e.target.value))}>
          <option value={10}>10 days</option>
          <option value={30}>30 days</option>
        </select>
      </div>

      <div className="field">
        <span className="field-label">Include subfolders by default</span>
        <ToggleSwitch checked={recursiveFolder} onChange={setRecursiveFolder} label="Include subfolders by default" />
      </div>

      <div className="field">
        <label className="field-label" htmlFor="set-parallel">
          Max parallel accounts
        </label>
        <select id="set-parallel" value={maxConcurrent} onChange={(e) => setMaxConcurrent(Number(e.target.value))}>
          <option value={1}>1 account</option>
          <option value={2}>2 accounts</option>
          <option value={3}>3 accounts</option>
          <option value={4}>4 accounts</option>
        </select>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="set-visibility">
          Default visibility
        </label>
        <select
          id="set-visibility"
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
        <span className="field-label">Default AI label</span>
        <ToggleSwitch checked={aiLabel} onChange={setAiLabel} label="Default AI label" />
      </div>

      {error ? <div className="alert error">{error}</div> : null}

      <div className="field">
        <span className="field-label">Setup</span>
        <div className="field-row">
          <button type="button" className="btn" onClick={onRunWizard} disabled={busy}>
            Re-run Setup Wizard
          </button>
          <span className="hint">Browser check, first account, sign-in and defaults, step by step.</span>
        </div>
      </div>
    </Modal>
  )
}
