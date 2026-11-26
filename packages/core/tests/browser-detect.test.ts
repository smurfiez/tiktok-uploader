import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { detectBrowsers, launchCandidates } from '../src/uploader/browser'

let home: string
let previousChrome: string | undefined

/** A real file is enough: detection only ever checks existence. */
const executable = (name: string): string => {
  const path = join(home, name)
  writeFileSync(path, '#!/bin/sh\n', { mode: 0o755 })
  chmodSync(path, 0o755)
  return path
}

beforeEach(() => {
  previousChrome = process.env.CHROME_PATH
  delete process.env.CHROME_PATH
  home = mkdtempSync(join(tmpdir(), 'tiktok-detect-'))
})

afterEach(() => {
  if (previousChrome === undefined) delete process.env.CHROME_PATH
  else process.env.CHROME_PATH = previousChrome
  rmSync(home, { recursive: true, force: true })
})

describe('detectBrowsers', () => {
  it('prefers CHROME_PATH over the configured path', () => {
    const env = executable('env-chrome')
    const configured = executable('settings-chrome')
    process.env.CHROME_PATH = env

    const result = detectBrowsers(configured)

    expect(result.selected).toEqual({ name: 'Custom', path: env, source: 'env' })
    expect(result.found[0]?.source).toBe('env')
  })

  it('uses the configured path when CHROME_PATH is unset', () => {
    const configured = executable('settings-only')

    const result = detectBrowsers(configured)

    expect(result.selected).toEqual({ name: 'Custom', path: configured, source: 'settings' })
  })

  it('ignores a configured path that does not exist', () => {
    const result = detectBrowsers(join(home, 'missing-chrome'))

    expect(result.found.some((browser) => browser.source === 'settings')).toBe(false)
  })

  it('falls back to auto detection without an explicit path', () => {
    const result = detectBrowsers()

    expect(result.selected === null || result.selected.source === 'auto').toBe(true)
    expect(result.found.some((browser) => browser.source === 'env')).toBe(false)
  })
})

describe('launchCandidates', () => {
  const chrome = { name: 'Chrome', path: '/browsers/chrome', source: 'auto' } as const
  const brave = { name: 'Brave', path: '/browsers/brave', source: 'auto' } as const

  it('launches the detected browsers in detection order', () => {
    expect(launchCandidates(undefined, [chrome, brave])).toEqual([
      { executablePath: chrome.path },
      { executablePath: brave.path }
    ])
  })

  it('tries only an explicit path, even when detection found others', () => {
    expect(launchCandidates('/explicit/chrome', [chrome, brave])).toEqual([
      { executablePath: '/explicit/chrome' }
    ])
  })

  it('falls back to the known channels only when detection found nothing', () => {
    expect(launchCandidates(undefined, [])).toEqual([{ channel: 'chrome' }, { channel: 'msedge' }])
  })

  it('follows detection precedence, so the UI cannot report a browser launch skips', () => {
    const env = executable('env-chrome')
    process.env.CHROME_PATH = env

    const result = detectBrowsers()

    expect(launchCandidates(undefined, result.found)[0]).toEqual({ executablePath: env })
  })
})
