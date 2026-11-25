import { useEffect, useRef } from 'react'

export type ShortcutMap = Record<string, () => void>

export interface KeyboardShortcutsOptions {
  /** Cmd/Ctrl + digit (0-9) actions, keyed by the digit. */
  digits?: ShortcutMap
  /** Global switch, e.g. off while a modal is open. */
  enabled?: boolean
}

const isTypingTarget = (el: HTMLElement | null): boolean =>
  Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))

/** Window-level Cmd/Ctrl shortcuts that never fire while typing or in a modal. */
export function useKeyboardShortcuts({ digits, enabled = true }: KeyboardShortcutsOptions) {
  // Latest handlers, so the window listener binds once.
  const latest = useRef({ digits, enabled })
  latest.current = { digits, enabled }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const current = latest.current
      if (!current.enabled || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
      if (!/^[0-9]$/.test(e.key)) return
      if (isTypingTarget(document.activeElement as HTMLElement | null)) return
      e.preventDefault()
      current.digits?.[e.key]?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
