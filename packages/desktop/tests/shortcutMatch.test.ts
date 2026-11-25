import { describe, expect, it } from 'vitest'

import { isTypingTarget, matchShortcut } from '../src/renderer/src/hooks/useKeyboardShortcuts'

const press = (key: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }> = {}) => ({
  key,
  ...mods
})

describe('matchShortcut', () => {
  it('matches Cmd and Ctrl alike for mod', () => {
    expect(matchShortcut(press('0', { metaKey: true }), 'mod+0')).toBe(true)
    expect(matchShortcut(press('0', { ctrlKey: true }), 'mod+0')).toBe(true)
  })

  it('rejects an unmodified press for a mod binding and any Alt press', () => {
    expect(matchShortcut(press(','), 'mod+,')).toBe(false)
    expect(matchShortcut(press(',', { altKey: true, metaKey: true }), 'mod+,')).toBe(false)
  })

  it('separates shifted letters from plain ones', () => {
    expect(matchShortcut(press('O', { metaKey: true, shiftKey: true }), 'mod+shift+o')).toBe(true)
    expect(matchShortcut(press('o', { metaKey: true }), 'mod+shift+o')).toBe(false)
    expect(matchShortcut(press('o', { metaKey: true, shiftKey: true }), 'mod+o')).toBe(false)
  })

  it('does not fire a digit shortcut while shift produces a symbol', () => {
    expect(matchShortcut(press('!', { metaKey: true, shiftKey: true }), 'mod+1')).toBe(false)
    expect(matchShortcut(press('!', { metaKey: true, shiftKey: true }), 'mod+shift+1')).toBe(false)
  })

  it('matches named keys case-insensitively', () => {
    expect(matchShortcut(press('Enter', { metaKey: true }), 'mod+enter')).toBe(true)
    expect(matchShortcut(press('Enter', { metaKey: true, shiftKey: true }), 'mod+enter')).toBe(false)
  })

  it('matches a bare key without a modifier', () => {
    expect(matchShortcut(press('F1'), 'f1')).toBe(true)
    expect(matchShortcut(press('F1', { metaKey: true }), 'f1')).toBe(false)
    expect(matchShortcut(press('F1', { ctrlKey: true }), 'f1')).toBe(false)
    expect(matchShortcut(press('F1', { altKey: true }), 'f1')).toBe(false)
  })

  it('falls back to the Slash code for the / binding', () => {
    expect(matchShortcut({ key: 'Divide', code: 'Slash', metaKey: true }, 'mod+/')).toBe(true)
    expect(matchShortcut({ key: 'Divide', code: 'NumpadDivide', metaKey: true }, 'mod+/')).toBe(false)
    expect(matchShortcut({ key: 'Divide', code: 'Slash' }, 'mod+/')).toBe(false)
  })
})

describe('isTypingTarget', () => {
  const fake = (tagName: string, isContentEditable = false) =>
    ({ tagName, isContentEditable }) as unknown as HTMLElement

  it('guards text fields and editable content', () => {
    expect(isTypingTarget(fake('INPUT'))).toBe(true)
    expect(isTypingTarget(fake('TEXTAREA'))).toBe(true)
    expect(isTypingTarget(fake('SELECT'))).toBe(true)
    expect(isTypingTarget(fake('DIV', true))).toBe(true)
  })

  it('lets plain elements and no focus through', () => {
    expect(isTypingTarget(fake('DIV'))).toBe(false)
    expect(isTypingTarget(fake('BUTTON'))).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})
