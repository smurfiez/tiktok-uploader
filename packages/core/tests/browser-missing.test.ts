import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createJob, runQueue } from '../src/queue'
import { loginInteractive } from '../src/uploader/auth'
import { BrowserNotFoundError } from '../src/uploader/browser'
import type { Settings } from '../src/types'

const settings: Settings = {
  defaultAccount: 'main',
  headless: true,
  browserPath: '',
  maxScheduleDays: 10,
  visibility: 'friends',
  aiLabel: false
}

/** The desktop app keys its "Get Chrome" prompt on this error type, so core must not wrap it. */
const missingBrowser = '/nonexistent/chrome-for-test'

let home: string
let previousHome: string | undefined
let previousChrome: string | undefined

beforeEach(() => {
  previousHome = process.env.TIKTOK_UPLOADER_HOME
  previousChrome = process.env.CHROME_PATH
  home = mkdtempSync(join(tmpdir(), 'tiktok-browser-'))
  process.env.TIKTOK_UPLOADER_HOME = home
  delete process.env.CHROME_PATH
})

afterEach(() => {
  if (previousHome === undefined) delete process.env.TIKTOK_UPLOADER_HOME
  else process.env.TIKTOK_UPLOADER_HOME = previousHome
  if (previousChrome === undefined) delete process.env.CHROME_PATH
  else process.env.CHROME_PATH = previousChrome
  rmSync(home, { recursive: true, force: true })
})

describe('missing browser', () => {
  it('runQueue rejects with BrowserNotFoundError', async () => {
    // the queue preflights video files before launching, so the fixture must exist
    const videoPath = join(home, 'a.mp4')
    writeFileSync(videoPath, 'video')
    const jobs = [createJob({ videoPath }, settings)]

    await expect(
      runQueue({
        accountId: 'main',
        jobs,
        browserPath: missingBrowser,
        shouldStop: () => false,
        onEvent: () => {}
      })
    ).rejects.toBeInstanceOf(BrowserNotFoundError)
  })

  it('loginInteractive rejects with BrowserNotFoundError', async () => {
    await expect(
      loginInteractive({ accountId: 'main', browserPath: missingBrowser, report: () => {} })
    ).rejects.toBeInstanceOf(BrowserNotFoundError)
  })
})
