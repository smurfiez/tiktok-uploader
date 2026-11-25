import { describe, expect, it } from 'vitest'

import { searchHelp, shortcutRows, TROUBLESHOOTING } from '../src/renderer/src/helpContent'

describe('searchHelp', () => {
  it('finds the captcha troubleshooting entry', () => {
    const results = searchHelp('captcha')
    expect(results.troubleshooting.length).toBeGreaterThan(0)
    expect(results.troubleshooting.some((entry) => /captcha/i.test(entry.symptom))).toBe(true)
  })

  it('is case-insensitive and scoped to a tab', () => {
    const results = searchHelp('JITTER', 'scheduling')
    expect(results.scheduling.some((card) => /jitter/i.test(card.title))).toBe(true)
    expect(results.troubleshooting).toHaveLength(0)
    expect(results.quick).toHaveLength(0)
  })

  it('searches every tab when no tab is given', () => {
    const results = searchHelp('sidecar')
    expect(results.quick.length + results.scheduling.length + results.troubleshooting.length).toBeGreaterThan(0)
  })

  it('returns the bundled content unchanged without a query', () => {
    const results = searchHelp('')
    expect(results.quick).toHaveLength(5)
    expect(results.troubleshooting).toHaveLength(TROUBLESHOOTING.length)
    expect(results.shortcuts.length).toBeGreaterThan(0)
  })
})

describe('troubleshooting content', () => {
  it('has eight entries with a symptom, cause and numbered fixes', () => {
    expect(TROUBLESHOOTING).toHaveLength(8)
    for (const entry of TROUBLESHOOTING) {
      expect(entry.symptom.trim()).not.toBe('')
      expect(entry.cause.trim()).not.toBe('')
      expect(entry.fix.length).toBeGreaterThan(0)
      expect(entry.fix.every((step) => step.trim() !== '')).toBe(true)
    }
  })
})

describe('shortcutRows', () => {
  it('labels the modifier for mac and other platforms', () => {
    expect(shortcutRows(true)[0].keys).toEqual(['Cmd', '0'])
    expect(shortcutRows(false)[0].keys).toEqual(['Ctrl', '0'])
    expect(shortcutRows(true).some((row) => row.keys.includes('Ctrl'))).toBe(false)
    expect(shortcutRows(false).some((row) => row.keys.includes('Cmd'))).toBe(false)
  })

  it('lists a bare F1 binding', () => {
    expect(shortcutRows(true).some((row) => row.keys.join('+') === 'F1')).toBe(true)
  })
})
