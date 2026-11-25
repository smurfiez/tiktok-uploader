import { useEffect, useState } from 'react'
import {
  HELP_TABS,
  isMacPlatform,
  QUICK_STEPS,
  SCHEDULING_CARDS,
  searchHelp,
  shortcutRows,
  SYSTEM_CARDS,
  TROUBLESHOOTING
} from '../helpContent'
import type { HelpAction, HelpCard, HelpEntry, HelpTab } from '../helpContent'
import {
  CopyIcon,
  ExternalLinkIcon,
  FolderOpenIcon,
  SearchIcon,
  SparklesIcon
} from './Icons'
import { Modal } from './Modal'

type Diagnostics = Awaited<ReturnType<typeof window.api.system.diagnostics>>

const ACTION_LABELS: Record<HelpAction, string> = {
  settings: 'Open Settings',
  data: 'Open Data Folder',
  wizard: 'Run Setup Wizard'
}

const OS_LABELS: Record<string, string> = {
  darwin: 'macOS',
  win32: 'Windows',
  linux: 'Linux'
}

const GUIDE_URL = 'https://github.com/smurfiez/tiktok-uploader/blob/main/docs/USER_GUIDE.md'

export interface HelpModalProps {
  initialTab?: HelpTab
  onClose: () => void
  onOpenSettings?: () => void
  onOpenDataFolder?: () => void
  onRunWizard?: () => void
}

function Card({ card }: { card: HelpCard }) {
  return (
    <div className="help-card">
      <h3>{card.title}</h3>
      <p>{card.body}</p>
      {card.points ? (
        <ul>
          {card.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

function Entry({ entry, onAction }: { entry: HelpEntry; onAction: (action: HelpAction) => void }) {
  const action = entry.action
  return (
    <div className="help-card help-entry">
      <h3>{entry.symptom}</h3>
      <p className="hint">
        <strong>Likely cause:</strong> {entry.cause}
      </p>
      <ol className="steps-list help-fix">
        {entry.fix.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {action ? (
        <div className="help-actions">
          <button type="button" className="btn sm" onClick={() => onAction(action)}>
            {ACTION_LABELS[action]}
          </button>
        </div>
      ) : null}
    </div>
  )
}

export function HelpModal({
  initialTab = 'quick',
  onClose,
  onOpenSettings,
  onOpenDataFolder,
  onRunWizard
}: HelpModalProps) {
  const [tab, setTab] = useState<HelpTab>(initialTab)
  const [query, setQuery] = useState('')
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null)
  const [copied, setCopied] = useState('')
  const isMac = isMacPlatform()

  useEffect(() => {
    let alive = true
    void window.api.system
      .diagnostics()
      .then((next) => {
        if (alive) setDiagnostics(next)
      })
      .catch(() => {
        if (alive) setDiagnostics(null)
      })
    return () => {
      alive = false
    }
  }, [])

  const openDataFolder = () => {
    if (onOpenDataFolder) onOpenDataFolder()
    else void window.api.system.openDataDir()
  }

  const runAction = (action: HelpAction) => {
    if (action === 'settings') onOpenSettings?.()
    else if (action === 'data') openDataFolder()
    else if (action === 'wizard') onRunWizard?.()
  }

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(`${label} copied`)
    } catch {
      setCopied('Could not copy to the clipboard')
    }
  }

  const searching = query.trim().length > 0
  const results = searching ? searchHelp(query, undefined, isMac) : null
  const found = results
    ? results.quick.length +
      results.scheduling.length +
      results.troubleshooting.length +
      results.system.length +
      results.shortcuts.length
    : 0

  const shortcuts = shortcutRows(isMac)
  const selected = diagnostics?.browser.selected ?? null
  const diagnosticText = diagnostics
    ? [
        `TikTok Uploader ${diagnostics.appVersion}`,
        `OS: ${OS_LABELS[diagnostics.platform] ?? diagnostics.platform}`,
        `Data directory: ${diagnostics.dataDir}`,
        `Browser: ${selected ? `${selected.name} (${selected.path})` : 'not detected'}`
      ].join('\n')
    : 'Diagnostics unavailable'

  const renderEntry = (entry: HelpEntry) => <Entry key={entry.symptom} entry={entry} onAction={runAction} />
  const renderCard = (card: HelpCard) => <Card key={card.title} card={card} />

  return (
    <Modal
      title="Help Center"
      subtitle="Bundled with the app — works offline."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <span className="hint">
            <kbd className="kbd">F1</kbd> or <kbd className="kbd">{isMac ? 'Cmd' : 'Ctrl'} + /</kbd> reopens
            this help.
          </span>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      <div className="help-search">
        <SearchIcon size={14} />
        <input
          type="search"
          value={query}
          placeholder="Search help — captcha, jitter, sidecar, locked…"
          aria-label="Search help"
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="tabs" role="tablist" aria-label="Help sections">
        {HELP_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={!searching && tab === id}
            className={!searching && tab === id ? 'tab active' : 'tab'}
            onClick={() => {
              setQuery('')
              setTab(id)
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {results ? (
        found ? (
          <>
            <p className="hint">
              {found} match{found === 1 ? '' : 'es'} for “{query.trim()}”
            </p>
            {results.troubleshooting.map(renderEntry)}
            {results.scheduling.map(renderCard)}
            {results.quick.map((step) => (
              <Card key={step.title} card={{ title: step.title, body: step.body }} />
            ))}
            {results.system.map(renderCard)}
            {results.shortcuts.length ? (
              <div className="help-card">
                <h3>Keyboard shortcuts</h3>
                <table className="shortcut-table">
                  <tbody>
                    {results.shortcuts.map((row) => (
                      <tr key={`${row.keys.join('+')}-${row.label}`}>
                        <td>
                          {row.keys.map((key) => (
                            <kbd key={key} className="kbd">
                              {key}
                            </kbd>
                          ))}
                        </td>
                        <td>{row.label}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </>
        ) : (
          <div className="empty-card">
            <h2>No matches</h2>
            <p>Try a shorter word, or browse the tabs above.</p>
          </div>
        )
      ) : tab === 'quick' ? (
        <>
          <div className="steps-card">
            <p className="hint">From a fresh install to your first scheduled upload.</p>
            <ol className="steps-list">
              {QUICK_STEPS.map((step) => (
                <li key={step.title}>
                  <span>
                    <strong>{step.title}</strong> — {step.body}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="alert">
            <strong>Caption tip:</strong> put a <code>clip.txt</code> next to <code>clip.mp4</code> and its
            text becomes the caption. Nothing to prepare? The cleaned-up filename is used instead.
          </div>
          {onRunWizard ? (
            <div className="help-actions">
              <button type="button" className="btn" onClick={onRunWizard}>
                <SparklesIcon />
                Run Setup Wizard
              </button>
              <span className="hint">Browser check, first account, sign-in and defaults.</span>
            </div>
          ) : null}
        </>
      ) : tab === 'scheduling' ? (
        <>{SCHEDULING_CARDS.map(renderCard)}</>
      ) : tab === 'troubleshooting' ? (
        <>
          <p className="hint">{TROUBLESHOOTING.length} common problems, with the fix that usually works.</p>
          {TROUBLESHOOTING.map(renderEntry)}
        </>
      ) : (
        <>
          <div className="help-card">
            <h3>Keyboard shortcuts</h3>
            <p className="hint">
              {isMac ? 'Cmd' : 'Ctrl'} on this computer. Shortcuts are ignored while typing or in a dialog.
            </p>
            <table className="shortcut-table">
              <tbody>
                {shortcuts.map((row) => (
                  <tr key={`${row.keys.join('+')}-${row.label}`}>
                    <td>
                      {row.keys.map((key) => (
                        <kbd key={key} className="kbd">
                          {key}
                        </kbd>
                      ))}
                    </td>
                    <td>{row.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="help-card">
            <h3>System info</h3>
            <dl className="kv-grid">
              <dt>App version</dt>
              <dd>{diagnostics?.appVersion ?? '—'}</dd>
              <dt>Operating system</dt>
              <dd>{diagnostics ? (OS_LABELS[diagnostics.platform] ?? diagnostics.platform) : '—'}</dd>
              <dt>Detected browser</dt>
              <dd title={selected?.path}>
                {diagnostics ? (selected ? `${selected.name} — ${selected.path}` : 'Not detected') : 'Checking…'}
              </dd>
              <dt>Data directory</dt>
              <dd>
                <span className="data-path" title={diagnostics?.dataDir}>
                  {diagnostics?.dataDir ?? '—'}
                </span>
              </dd>
            </dl>
            <div className="help-actions">
              <button type="button" className="btn" onClick={openDataFolder}>
                <FolderOpenIcon />
                Open Folder
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={!diagnostics}
                onClick={() => void copy('Path', diagnostics?.dataDir ?? '')}
              >
                <CopyIcon />
                Copy Path
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => void copy('Diagnostics', diagnosticText)}
              >
                <CopyIcon />
                Copy Diagnostics
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => void window.api.openExternal(GUIDE_URL)}
              >
                <ExternalLinkIcon />
                User Guide on GitHub
              </button>
            </div>
            {copied ? (
              <span className="hint" role="status">
                {copied}
              </span>
            ) : null}
          </div>

          {SYSTEM_CARDS.map(renderCard)}
        </>
      )}
    </Modal>
  )
}
