/**
 * Launches the user's own Chromium through Playwright's persistent context, so
 * cookies, localStorage and device tokens survive between runs. No bundled
 * browser, no spoofed user agent: `playwright-core` reports nothing about
 * itself, and the UA/TLS fingerprint matches the real binary.
 */

import { accessSync, constants, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { chromium, type BrowserContext, type Page } from 'playwright-core'

import { TIMING } from '../selectors'
import { launchElectronContext } from './electron'

export class BrowserNotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BrowserNotFoundError'
  }
}

export interface LaunchContextOptions {
  userDataDir: string
  headless: boolean
  /** Explicit binary; falls back to CHROME_PATH, Chrome, Brave, Edge */
  browserPath?: string
  /** Drive Electron's Chromium over CDP instead of launching a browser */
  electron?: boolean
}

export interface LaunchedContext {
  context: BrowserContext
  page: Page
  close: () => Promise<void>
}

export interface DetectedBrowser {
  name: 'Chrome' | 'Brave' | 'Edge' | 'Chromium' | 'Custom'
  path: string
  source: 'env' | 'settings' | 'auto'
}

export interface BrowserDetectionResult {
  selected: DetectedBrowser | null
  found: DetectedBrowser[]
}

interface AutoCandidate {
  name: Exclude<DetectedBrowser['name'], 'Custom'>
  paths: string[]
}

/** Real install locations only: detection never spawns or probes a binary. */
function autoCandidates(): AutoCandidate[] {
  if (process.platform === 'darwin') {
    return [
      {
        name: 'Chrome',
        paths: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      },
      {
        name: 'Brave',
        paths: ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser']
      },
      {
        name: 'Edge',
        paths: ['/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
      },
      {
        name: 'Chromium',
        paths: [
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          ...(process.env.HOME
            ? [join(process.env.HOME, 'Applications/Chromium.app/Contents/MacOS/Chromium')]
            : [])
        ]
      }
    ]
  }

  if (process.platform === 'win32') {
    const programs = [
      process.env.PROGRAMFILES,
      process.env['PROGRAMFILES(X86)'],
      process.env.LOCALAPPDATA
    ].filter((dir): dir is string => Boolean(dir))
    const under = (...segments: string[]): string[] =>
      programs.map((dir) => join(dir, ...segments))

    return [
      {
        name: 'Chrome',
        paths: under('Google', 'Chrome', 'Application', 'chrome.exe')
      },
      {
        name: 'Brave',
        paths: under('BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')
      },
      {
        name: 'Edge',
        paths: under('Microsoft', 'Edge', 'Application', 'msedge.exe')
      },
      {
        name: 'Chromium',
        paths: under('Chromium', 'Application', 'chrome.exe')
      }
    ]
  }

  return [
    {
      name: 'Chrome',
      paths: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable']
    },
    {
      name: 'Brave',
      paths: ['/usr/bin/brave-browser', '/usr/bin/brave', '/snap/bin/brave']
    },
    {
      name: 'Edge',
      paths: ['/usr/bin/microsoft-edge', '/usr/bin/microsoft-edge-stable']
    },
    {
      name: 'Chromium',
      paths: ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium']
    }
  ]
}

/** A detected path only counts when it is a file the OS will execute. */
function launchable(path: string): boolean {
  try {
    if (!statSync(path).isFile()) return false
    // Windows has no execute bit; Playwright launches `.exe` files directly.
    if (process.platform !== 'win32') accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * Non-launching discovery for the diagnostics UI. Precedence matches
 * `launchContext`: CHROME_PATH, then the configured path, then Chrome, Brave,
 * Edge, Chromium.
 */
export function detectBrowsers(configuredPath?: string): BrowserDetectionResult {
  const found: DetectedBrowser[] = []
  const add = (browser: DetectedBrowser): void => {
    if (found.some((item) => item.path === browser.path)) return
    found.push(browser)
  }

  const env = process.env.CHROME_PATH?.trim()
  if (env && launchable(env)) add({ name: 'Custom', path: env, source: 'env' })

  const configured = configuredPath?.trim()
  if (configured && launchable(configured)) {
    add({ name: 'Custom', path: configured, source: 'settings' })
  }

  for (const candidate of autoCandidates()) {
    const path = candidate.paths.find(launchable)
    if (path) add({ name: candidate.name, path, source: 'auto' })
  }

  return { selected: found[0] ?? null, found }
}

function braveBinary(): string | undefined {
  const candidates =
    process.platform === 'darwin'
      ? ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser']
      : process.platform === 'win32'
        ? [
            join(process.env.PROGRAMFILES ?? 'C:\\Program Files', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')
          ]
        : ['/usr/bin/brave-browser', '/usr/bin/brave', '/snap/bin/brave']

  return candidates.find((candidate) => existsSync(candidate))
}

export async function launchContext(options: LaunchContextOptions): Promise<LaunchedContext> {
  if (options.electron ?? process.env.TIKTOK_UPLOADER_ELECTRON === '1') {
    const launched = await launchElectronContext(options)
    launched.page.setDefaultTimeout(TIMING.implicitWait)
    return launched
  }

  const explicit = process.env.CHROME_PATH?.trim() || options.browserPath?.trim()
  const brave = explicit ? undefined : braveBinary()

  const candidates: Array<{ executablePath?: string; channel?: 'chrome' | 'msedge' }> = []
  if (explicit) candidates.push({ executablePath: explicit })
  else {
    // Chrome first: Brave being installed must not silently override the
    // browser the user expects (settings / CHROME_PATH still win above).
    candidates.push({ channel: 'chrome' })
    if (brave) candidates.push({ executablePath: brave })
    candidates.push({ channel: 'msedge' })
  }

  const errors: string[] = []
  for (const candidate of candidates) {
    try {
      const context = await chromium.launchPersistentContext(options.userDataDir, {
        headless: options.headless,
        viewport: { width: 1280, height: 720 },
        locale: 'en-US',
        args: ['--disable-blink-features=AutomationControlled'],
        ...candidate
      })

      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
      })

      const page = context.pages()[0] ?? (await context.newPage())
      page.setDefaultTimeout(TIMING.implicitWait)

      return { context, page, close: () => context.close() }
    } catch (error) {
      errors.push(`${candidate.executablePath ?? candidate.channel}: ${(error as Error).message}`)
    }
  }

  throw new BrowserNotFoundError(
    `Could not start a Chromium browser (${errors.join('; ')}). ` +
      'Install Chrome, Edge or Brave, or set CHROME_PATH to its binary'
  )
}
