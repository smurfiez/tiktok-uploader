import { useEffect, useRef } from 'react'
import type { LogLine } from '../utils'
import { ChevronDownIcon, ChevronRightIcon } from './Icons'

export interface LogDrawerProps {
  logs: LogLine[]
  open: boolean
  running: boolean
  onToggle: () => void
  onClear: () => void
  onCopy: () => void
}

export function LogDrawer({ logs, open, running, onToggle, onClear, onCopy }: LogDrawerProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const errorCount = logs.filter((line) => line.level === 'error').length

  // Auto-scroll to the newest line.
  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [logs, open])

  return (
    <section className={`log-drawer ${open ? 'open' : 'closed'}`} aria-label="Activity log">
      <div className="log-header">
        <button
          type="button"
          className="btn ghost sm"
          aria-expanded={open}
          aria-controls="log-body"
          onClick={onToggle}
        >
          {open ? <ChevronDownIcon size={13} /> : <ChevronRightIcon size={13} />}
          Activity Log
        </button>
        <span className="hint">
          {running ? 'Running' : 'Idle'} · {logs.length} events
        </span>
        {errorCount ? (
          <span className="badge error">
            {errorCount} error{errorCount === 1 ? '' : 's'}
          </span>
        ) : null}
        <span className="spacer" />
        <button type="button" className="btn sm" onClick={onClear} disabled={!logs.length}>
          Clear
        </button>
        <button type="button" className="btn sm" onClick={onCopy} disabled={!logs.length}>
          Copy
        </button>
      </div>
      {open ? (
        <div className="log-body" id="log-body" ref={bodyRef} role="log" aria-live="polite">
          {logs.length === 0 ? (
            <div className="log-line">Waiting for events…</div>
          ) : (
            logs.map((line, i) => (
              <div key={`${line.ts}-${i}`} className={line.level === 'error' ? 'log-line error' : 'log-line'}>
                <span className="log-time">{line.ts}</span>
                <span>{line.message}</span>
              </div>
            ))
          )}
        </div>
      ) : null}
    </section>
  )
}
