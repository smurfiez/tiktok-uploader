import type {
  AccountLibrary,
  AccountPatch,
  AccountSummary,
  AuthStatus,
  BrowserMissingEvent,
  BrowserDetectionResult,
  Job,
  QueueEvent,
  Settings,
  StaggerRule,
  SyncLibraryResult,
  VideoItem
} from '@tiktok-uploader/core'

export interface ImportCookiesResult {
  ok: boolean
  signedIn?: boolean
  canceled?: boolean
  count?: number
  message: string
}

export interface SystemDiagnostics {
  appVersion: string
  platform: string
  dataDir: string
  browser: BrowserDetectionResult
}

/** Actions the native application menu sends to the renderer. */
export type MenuAction = 'open-help' | 'open-wizard' | 'open-settings'

export interface TiktokApi {
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  accounts: {
    list(): Promise<AccountSummary[]>
    add(input: { id?: string; label: string }): Promise<AccountSummary>
    label(input: { id: string; label: string }): Promise<AccountSummary>
    update(input: { id: string; patch: AccountPatch }): Promise<AccountSummary>
    remove(accountId: string): Promise<{ ok: boolean }>
  }
  auth: {
    status(accountId: string): Promise<AuthStatus>
    login(accountId: string): Promise<{ ok: boolean; message: string }>
    importCookies(accountId: string): Promise<ImportCookiesResult>
    importCookiesText(input: { accountId: string; text: string }): Promise<ImportCookiesResult>
    exportCookies(accountId: string): Promise<{ ok: boolean; path?: string }>
  }
  videos: {
    pick(): Promise<string[]>
    pickFolder(): Promise<string | null>
    list(directory: string, options?: { recursive?: boolean }): Promise<VideoItem[]>
    /** Files and folders resolved by main: sidecar title first, filename fallback. */
    inspect(paths: string[], options?: { recursive?: boolean }): Promise<VideoItem[]>
  }
  schedule: {
    stagger(count: number, rule: StaggerRule, accountId?: string): Promise<string[]>
  }
  system: {
    /** Versions, paths and the detected browser, for the diagnostics panel. */
    diagnostics(browserPath?: string): Promise<SystemDiagnostics>
    /** Native picker; resolves a macOS .app to the binary inside it. */
    pickBrowser(): Promise<string | null>
    openDataDir(): Promise<{ ok: boolean }>
  }
  queue: {
    load(accountId: string): Promise<Job[]>
    save(accountId: string, jobs: Job[]): Promise<{ ok: boolean }>
    append(input: { accountId: string; jobs: Job[] }): Promise<{ added: number; total: number }>
    start(input: {
      accountId: string
      jobs: Job[]
      headed?: boolean
      /** Runs only these jobs while persisting the full queue. */
      jobIds?: string[]
    }): Promise<{ started: boolean; error?: string }>
    startAll(input: { accountIds: string[]; headed?: boolean }): Promise<{ started: string[]; queued: string[]; skipped: string[] }>
    stop(accountId: string): Promise<{ stopped: boolean }>
  }
  library: {
    load(accountId: string): Promise<AccountLibrary | null>
    sync(accountId: string, maxItems?: number): Promise<SyncLibraryResult>
  }
  events: {
    onQueue(callback: (event: QueueEvent | BrowserMissingEvent) => void): () => void
    /** Native menu actions, e.g. Help → Quick Help & Shortcuts. */
    onMenuAction(callback: (action: MenuAction) => void): () => void
  }
  files: {
    /** Electron's webUtils.getPathForFile, for drag and drop */
    getPathForFile(file: File): string
  }
  reveal(path: string): Promise<void>
  openExternal(url: string): Promise<{ ok: boolean }>
}

declare global {
  interface Window {
    api: TiktokApi
  }
}

export {}
