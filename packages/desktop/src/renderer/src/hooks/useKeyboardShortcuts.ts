import { useEffect, useRef } from 'react'

export type ShortcutMap = Record<string, () => void>

export interface KeyboardShortcutsOptions {
  /** Actions keyed by binding id, e.g. `mod+k` or `mod+shift+o`. */
  bindings?: ShortcutMap
  /** Global switch, e.g. off while a modal is open. */
  enabled?: boolean
}

export interface ShortcutEvent {
  key: string
  /** Physical key, so `/` still matches when a layout remaps the character. */
  code?: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
}

/** `mod` means Cmd on macOS and Ctrl elsewhere; a binding without it needs no modifier. */
export function matchShortcut(event: ShortcutEvent, binding: string): boolean {
  const parts = binding.toLowerCase().split('+')
  const key = parts.pop() ?? ''
  if (event.altKey) return false
  if (parts.includes('mod') !== Boolean(event.metaKey || event.ctrlKey)) return false
  if (parts.includes('shift') !== Boolean(event.shiftKey)) return false
  return event.key.toLowerCase() === key || (key === '/' && event.code === 'Slash')
}

export function isTypingTarget(el: HTMLElement | null): boolean {
  return Boolean(
    el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
  )
}

/** Window-level Cmd/Ctrl shortcuts that never fire while typing or in a modal. */
export function useKeyboardShortcuts({ bindings, enabled = true }: KeyboardShortcutsOptions) {
  // Latest handlers, so the window listener binds once.
  const latest = useRef({ bindings, enabled })
  latest.current = { bindings, enabled }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const current = latest.current
      if (!current.enabled) return
      if (isTypingTarget(document.activeElement as HTMLElement | null)) return
      for (const [binding, run] of Object.entries(current.bindings ?? {})) {
        if (!matchShortcut(e, binding)) continue
        e.preventDefault()
        run()
        return
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
