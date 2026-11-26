import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import type {
  AccountLibrary,
  AccountSummary,
  BrowserMissingEvent,
  Job,
  QueueEvent,
  Settings,
  ThemeMode,
  VideoItem
} from '@tiktok-uploader/core'
import type { LogLine, ToastItem } from './utils'
import { baseName, errText, isAuthFailure, newJob, shiftInvalidSchedules, shouldShowWizard, stamp, validateRowSchedule } from './utils'
import { AccountChip } from './components/AccountChip'
import { AccountSettingsModal } from './components/AccountSettingsModal'
import { BrowserHelpModal } from './components/BrowserHelpModal'
import { AccountsOverview } from './components/AccountsOverview'
import { BulkModal } from './components/BulkModal'
import { ConfirmDialog } from './components/ConfirmDialog'
import { ConfirmModal } from './components/ConfirmModal'
import { CopyToAccountsModal } from './components/CopyToAccountsModal'
import { HelpModal } from './components/HelpModal'
import { ImportCookiesModal } from './components/ImportCookiesModal'
import { LogDrawer } from './components/LogDrawer'
import { Modal } from './components/Modal'
import { OnboardingWizard } from './components/OnboardingWizard'
import { QueueWorkspace } from './components/QueueWorkspace'
import type { WorkspaceTab } from './components/QueueWorkspace'
import { SettingsModal } from './components/SettingsModal'
import { Sidebar } from './components/Sidebar'
import { TikTokLibraryView } from './components/TikTokLibraryView'
import { ToastStack } from './components/ToastStack'
import { ToggleSwitch } from './components/ToggleSwitch'
import type { HelpTab } from './helpContent'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { PlayIcon, PlusIcon, StopIcon } from './components/Icons'

const isActiveJob = (job: Job): boolean =>
  job.status === 'pending' || job.status === 'running' || job.status === 'failed'

const isRunnableJob = (job: Job): boolean => job.status === 'pending' || job.status === 'failed'

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [accountId, setAccountId] = useState('')
  const [overview, setOverview] = useState(false)
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('queue')
  const [jobs, setJobs] = useState<Job[]>([])
  const [runningAccounts, setRunningAccounts] = useState<Set<string>>(() => new Set())
  const [stoppingAccounts, setStoppingAccounts] = useState<Set<string>>(() => new Set())
  const [headed, setHeaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [logs, setLogs] = useState<LogLine[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [filter, setFilter] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [startOpen, setStartOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [wizardOpen, setWizardOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [helpTab, setHelpTab] = useState<HelpTab>('quick')
  const [addOpen, setAddOpen] = useState(false)
  const [editAccount, setEditAccount] = useState<AccountSummary | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [importAccount, setImportAccount] = useState<AccountSummary | null>(null)
  const [copyJobs, setCopyJobs] = useState<Job[] | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [formBusy, setFormBusy] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [browserHelp, setBrowserHelp] = useState(false)
  const [authChecking, setAuthChecking] = useState(false)
  const [signedOutDismissed, setSignedOutDismissed] = useState(false)
  const [library, setLibrary] = useState<AccountLibrary | null>(null)
  const [libraryFor, setLibraryFor] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [libraryHasMore, setLibraryHasMore] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastTimers = useRef<number[]>([])
  const saveTimer = useRef<number | undefined>(undefined)
  const refreshTimer = useRef<number | undefined>(undefined)
  const accountIdRef = useRef('')
  const accountsRef = useRef<AccountSummary[]>([])
  /** Latest queue, for handlers that run after an await. */
  const jobsRef = useRef<Job[]>([])

  const addLog = useCallback((message: string, level: 'info' | 'error' = 'info') => {
    setLogs((prev) => [...prev.slice(-499), { ts: stamp(), message, level }])
  }, [])

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev, { id, message, tone }])
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id))
      toastTimers.current = toastTimers.current.filter((t) => t !== timer)
    }, 3500)
    toastTimers.current.push(timer)
  }, [])

  const openHelp = useCallback((tab: HelpTab = 'quick') => {
    setHelpTab(tab)
    setHelpOpen(true)
  }, [])

  useEffect(() => {
    return () => {
      for (const timer of toastTimers.current) window.clearTimeout(timer)
      window.clearTimeout(refreshTimer.current)
    }
  }, [])

  useEffect(() => {
    accountIdRef.current = accountId
    // The dismissal belongs to the account the user saw, not to the app.
    setSignedOutDismissed(false)
  }, [accountId])

  useEffect(() => {
    accountsRef.current = accounts
  }, [accounts])

  const labelOf = useCallback((id: string) => accountsRef.current.find((a) => a.id === id)?.label ?? 'this account', [])

  const currentAccount = useMemo(() => accounts.find((a) => a.id === accountId), [accounts, accountId])
  const recursiveFolder = currentAccount?.recursiveFolder ?? settings?.recursiveFolder ?? false
  const maxScheduleDays = currentAccount?.defaults?.maxScheduleDays ?? settings?.maxScheduleDays ?? 10
  const isCurrentRunning = Boolean(accountId && runningAccounts.has(accountId))
  const isCurrentStopping = Boolean(accountId && stoppingAccounts.has(accountId))

  const accountDefaults = useCallback(
    (account?: AccountSummary) => ({
      visibility: account?.defaults?.visibility ?? settings?.visibility ?? 'everyone',
      aiLabel: account?.defaults?.aiLabel ?? settings?.aiLabel ?? true
    }),
    [settings]
  )

  const theme: ThemeMode = settings?.theme ?? 'system'

  // Follow the OS when the theme is 'system'.
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  const persist = useCallback(
    (account: string, next: Job[]) => {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        void window.api.queue.save(account, next).catch((e: unknown) => addLog(`Save queue failed: ${errText(e)}`, 'error'))
      }, 250)
    },
    [addLog]
  )

  const commit = useCallback(
    (next: Job[]) => {
      jobsRef.current = next
      setJobs(next)
      if (accountIdRef.current) persist(accountIdRef.current, next)
    },
    [persist]
  )

  const replaceJobs = useCallback((next: Job[]) => {
    jobsRef.current = next
    setJobs(next)
  }, [])

  const refreshAccounts = useCallback(async () => {
    try {
      const list = await window.api.accounts.list()
      accountsRef.current = list
      setAccounts(list)
      // Main is the truth for what is running: a run that died without an event
      // must not leave the account stuck in `runningAccounts`.
      const live = new Set(list.filter((a) => a.running).map((a) => a.id))
      setRunningAccounts((prev) => {
        if (live.size === prev.size && [...live].every((id) => prev.has(id))) return prev
        return live
      })
      setStoppingAccounts((prev) => {
        const next = new Set([...prev].filter((id) => live.has(id)))
        return next.size === prev.size ? prev : next
      })
      setAccountId((current) => (list.some((a) => a.id === current) ? current : list[0]?.id ?? ''))
      if (!list.length) setOverview(true)
      return list
    } catch (e) {
      addLog(`Could not list accounts: ${errText(e)}`, 'error')
      return []
    }
  }, [addLog])

  /** Sidebar counts for background accounts update often; coalesce the reloads. */
  const refreshSoon = useCallback(() => {
    window.clearTimeout(refreshTimer.current)
    refreshTimer.current = window.setTimeout(() => void refreshAccounts(), 350)
  }, [refreshAccounts])

  // Initial bootstrap: settings + accounts.
  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const [loaded, list] = await Promise.all([window.api.settings.get(), window.api.accounts.list()])
        if (!alive) return
        setSettings(loaded)
        accountsRef.current = list
        setAccounts(list)
        setHeaded(!loaded.headless)
        const preferred = list.find((a) => a.id === loaded.defaultAccount) ?? list[0]
        if (preferred) setAccountId(preferred.id)
        else setOverview(true)
        // First run opens the wizard; an install that already has accounts predates
        // it, so mark it complete silently instead of surprising the user.
        const wizard = shouldShowWizard(list, loaded)
        if (wizard.open) setWizardOpen(true)
        if (wizard.migrate) {
          void window.api.settings
            .set({ onboardingCompleted: true })
            .catch((error: unknown) => {
              if (alive) addLog(`Could not save onboarding state: ${errText(error)}`, 'error')
            })
        }
      } catch (e) {
        if (alive) addLog(`Startup failed: ${errText(e)}`, 'error')
      }
    })()
    return () => {
      alive = false
    }
  }, [addLog])

  // Load the persisted queue whenever the account changes (and on mount).
  useEffect(() => {
    if (!accountId) {
      replaceJobs([])
      return
    }
    let alive = true
    replaceJobs([])
    void (async () => {
      try {
        const loaded = await window.api.queue.load(accountId)
        if (alive) replaceJobs(loaded)
      } catch (e) {
        if (alive) addLog(`Could not load the queue for ${labelOf(accountId)}: ${errText(e)}`, 'error')
      }
    })()
    return () => {
      alive = false
    }
  }, [accountId, addLog, labelOf, replaceJobs])

  // Ask the engine for the real session status: the account list is cached and
  // would otherwise show "Expired" after a CLI login or an app restart.
  useEffect(() => {
    if (!accountId || isCurrentRunning) return
    // Skip the headless browser launch when main checked this account recently:
    // switching accounts must stay instant and not collide with a library sync.
    const lastChecked = accountsRef.current.find((a) => a.id === accountId)?.lastCheckedAt
    if (lastChecked && Date.now() - new Date(lastChecked).getTime() < 5 * 60_000) return
    let alive = true
    setAuthChecking(true)
    void window.api.auth
      .status(accountId)
      .then((status) => {
        if (!alive || status.locked) return
        setAccounts((prev) => prev.map((account) => (account.id === accountId ? { ...account, signedIn: status.signedIn } : account)))
        if (!status.signedIn) {
          // Never surface the `tiktok-up login --account <id>` CLI hint in the UI.
          const clean = /tiktok-up login/i.test(status.message)
            ? 'Not signed in — click Sign In or Import Chrome Cookies'
            : status.message
          addLog(`${labelOf(accountId)}: ${clean}`, 'error')
        }
      })
      .catch((error: unknown) => {
        if (alive) addLog(`Session check failed: ${errText(error)}`, 'error')
      })
      .finally(() => {
        if (alive) setAuthChecking(false)
      })
    return () => {
      alive = false
    }
  }, [accountId, isCurrentRunning, addLog, labelOf])

  /** Force a fresh session check; the account switcher otherwise reuses a cached result. */
  const refreshSession = useCallback(
    async (id: string) => {
      setAuthChecking(true)
      try {
        const status = await window.api.auth.status(id)
        if (status.locked) return
        await refreshAccounts()
        if (!status.signedIn) {
          const clean = /tiktok-up login/i.test(status.message)
            ? 'Not signed in — click Sign In or Import Chrome Cookies'
            : status.message
          addLog(`${labelOf(id)}: ${clean}`, 'error')
        }
      } catch (error) {
        addLog(`Session check failed: ${errText(error)}`, 'error')
      } finally {
        setAuthChecking(false)
      }
    },
    [addLog, labelOf, refreshAccounts]
  )

  // Live queue events from main.
  useEffect(() => {
    return window.api.events.onQueue((event: QueueEvent | BrowserMissingEvent) => {
      const targetId = event.accountId ?? accountIdRef.current
      const prefix = accountsRef.current.length > 1 ? `[${labelOf(targetId)}] ` : ''
      switch (event.type) {
        case 'log':
          addLog(`${prefix}${event.message}`)
          break
        case 'job-stage': {
          const job = jobsRef.current.find((item) => item.id === event.jobId)
          addLog(`${prefix}${job ? `${baseName(job.videoPath)}: ` : ''}${event.stage}`)
          break
        }
        case 'job-status': {
          if (event.status === 'running') {
            setRunningAccounts((prev) => (prev.has(targetId) ? prev : new Set(prev).add(targetId)))
          }
          // Only the visible account mutates the rendered queue; background
          // accounts just refresh their sidebar counts.
          if (targetId === accountIdRef.current) {
            const next = jobsRef.current.map((job): Job =>
              job.id === event.jobId
                ? {
                    ...job,
                    status: event.status,
                    error: event.error ?? job.error,
                    screenshot: event.screenshot ?? job.screenshot
                  }
                : job
            )
            jobsRef.current = next
            setJobs(next)
          }
          refreshSoon()
          break
        }
        case 'auth-required': {
          // Never surface the `tiktok-up login --account <id>` CLI hint in the UI.
          const clean = /tiktok-up login/i.test(event.message)
            ? "This account isn't signed in to TikTok"
            : event.message
          addLog(`${prefix}${clean}`, 'error')
          setRunningAccounts((prev) => {
            const next = new Set(prev)
            next.delete(targetId)
            return next
          })
          setStoppingAccounts((prev) => {
            const next = new Set(prev)
            next.delete(targetId)
            return next
          })
          pushToast(`${labelOf(targetId)}: ${clean}`, 'error')
          refreshSoon()
          break
        }
        case 'browser-missing':
          // The wizard already explains a missing browser inline; a help modal
          // would open behind it and block the guided flow.
          if (!wizardOpen) setBrowserHelp(true)
          break
        case 'queue-done': {
          if (!event.cancelled) {
            addLog(
              `${prefix}queue finished — ${event.done} done, ${event.failed} failed, ${event.skipped} skipped`
            )
          }
          setRunningAccounts((prev) => {
            const next = new Set(prev)
            next.delete(targetId)
            return next
          })
          setStoppingAccounts((prev) => {
            const next = new Set(prev)
            next.delete(targetId)
            return next
          })
          if (!event.cancelled) {
            pushToast(
              `${labelOf(targetId)}: queue finished (${event.done} done, ${event.failed} failed)`,
              event.failed ? 'error' : 'ok'
            )
          }
          refreshSoon()
          break
        }
      }
    })
  }, [addLog, labelOf, pushToast, refreshSoon, wizardOpen])

  const updateJob = useCallback(
    (id: string, patch: Partial<Job>) => {
      commit(
        jobsRef.current.map((job): Job => {
          if (job.id !== id) return job
          const next: Job = { ...job, ...patch }
          // Drafts and private posts cannot be scheduled on TikTok.
          if (next.draft || next.visibility === 'private') next.schedule = null
          return next
        })
      )
    },
    [commit]
  )

  const removeJob = useCallback(
    (id: string) => commit(jobsRef.current.filter((job) => job.id !== id)),
    [commit]
  )

  /** Swaps a row with its visible (active) neighbour, keeping finished rows in place. */
  const moveJob = useCallback(
    (id: string, delta: number) => {
      const current = jobsRef.current
      const active = current.filter(isActiveJob)
      const index = active.findIndex((job) => job.id === id)
      if (index < 0) return
      const neighbour = active[index + delta]
      if (!neighbour) return
      const next = [...current]
      const from = next.findIndex((job) => job.id === id)
      const to = next.findIndex((job) => job.id === neighbour.id)
      next[from] = neighbour
      next[to] = current[from]
      commit(next)
    },
    [commit]
  )

  const fixSchedules = useCallback(() => {
    const before = jobsRef.current
    const next = shiftInvalidSchedules(
      before,
      currentAccount?.defaults?.bulkEvery,
      maxScheduleDays,
      new Date()
    )
    const fixed = next.filter((job, index) => job !== before[index]).length
    // Rows the repair could not fit inside the account's horizon.
    const left = next.filter(
      (job) => isActiveJob(job) && validateRowSchedule(job.schedule, maxScheduleDays)?.level === 'error'
    ).length
    if (!fixed) {
      const message = left
        ? `${left} schedule(s) cannot fit inside the ${maxScheduleDays}-day window`
        : 'No invalid schedules to fix'
      addLog(message, left ? 'error' : 'info')
      pushToast(message, left ? 'error' : 'info')
      return
    }
    commit(next)
    addLog(
      left
        ? `Shifted ${fixed} invalid schedule(s) forward; ${left} still outside the ${maxScheduleDays}-day window`
        : `Shifted ${fixed} invalid schedule(s) forward`
    )
    pushToast(
      left
        ? `Fixed ${fixed} schedule${fixed === 1 ? '' : 's'} · ${left} need a shorter interval`
        : `Fixed ${fixed} schedule${fixed === 1 ? '' : 's'}`,
      left ? 'info' : 'ok'
    )
  }, [addLog, commit, currentAccount, maxScheduleDays, pushToast])

  const addItems = useCallback(
    (items: VideoItem[]) => {
      const current = jobsRef.current
      const known = new Set(current.map((j) => j.videoPath))
      const added = items
        .filter((item) => item.path && !known.has(item.path))
        .map((item) => {
          known.add(item.path)
          return newJob(item.path, item.title, accountDefaults(currentAccount), item.hasSidecar)
        })
      if (!added.length) {
        addLog('No new videos to add')
        pushToast('No new videos to add', 'info')
        return
      }
      commit([...current, ...added])
      addLog(`Added ${added.length} video(s)`)
      pushToast(`Added ${added.length} video${added.length === 1 ? '' : 's'}`, 'ok')
    },
    [accountDefaults, addLog, commit, currentAccount, pushToast]
  )

  function pathsFromTransfer(transfer: DataTransfer): string[] {
    const paths: string[] = []
    const items = Array.from(transfer.items)
    if (items.length) {
      for (const item of items) {
        if (item.kind !== 'file') continue
        const file = item.getAsFile()
        if (!file) continue
        try {
          const path = window.api.files.getPathForFile(file)
          if (path) paths.push(path)
        } catch {
          // ignore files the preload cannot map
        }
      }
      return paths
    }
    for (const file of Array.from(transfer.files)) {
      try {
        const path = window.api.files.getPathForFile(file)
        if (path) paths.push(path)
      } catch {
        // ignore
      }
    }
    return paths
  }

  const addVideos = useCallback(async () => {
    try {
      const paths = await window.api.videos.pick()
      if (paths.length) addItems(await window.api.videos.inspect(paths))
    } catch (e) {
      addLog(`Add videos failed: ${errText(e)}`, 'error')
    }
  }, [addItems, addLog])

  const addFolder = useCallback(async () => {
    try {
      const dir = await window.api.videos.pickFolder()
      if (!dir) return
      addItems(await window.api.videos.inspect([dir], { recursive: recursiveFolder }))
    } catch (e) {
      addLog(`Add folder failed: ${errText(e)}`, 'error')
    }
  }, [addItems, addLog, recursiveFolder])

  async function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDragOver(false)
    const paths = pathsFromTransfer(e.dataTransfer)
    if (!paths.length) {
      addLog('Dropped items had no readable path', 'error')
      return
    }
    try {
      addItems(await window.api.videos.inspect(paths, { recursive: recursiveFolder }))
    } catch (error) {
      addLog(`Could not add the dropped items: ${errText(error)}`, 'error')
    }
  }

  async function dropOnAccount(e: DragEvent<HTMLButtonElement>, target: AccountSummary) {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    setDropTarget(null)
    const paths = pathsFromTransfer(e.dataTransfer)
    if (!paths.length) {
      addLog('Dropped items had no readable path', 'error')
      return
    }
    const recursive = target.recursiveFolder ?? settings?.recursiveFolder ?? false
    let found: VideoItem[]
    try {
      found = await window.api.videos.inspect(paths, { recursive })
    } catch (error) {
      pushToast(`Could not read the dropped items: ${errText(error)}`, 'error')
      return
    }
    if (!found.length) {
      pushToast('No videos found in the dropped items', 'error')
      return
    }
    if (target.id === accountIdRef.current) {
      addItems(found)
      return
    }
    try {
      const jobsToAdd = found.map((item) => newJob(item.path, item.title, accountDefaults(target), item.hasSidecar))
      const result = await window.api.queue.append({ accountId: target.id, jobs: jobsToAdd })
      const count = result.added
      addLog(`Added ${count} video(s) to ${target.label}`)
      pushToast(
        count
          ? `Added ${count} video${count === 1 ? '' : 's'} to "${target.label}"`
          : `Those videos are already queued on "${target.label}"`,
        count ? 'ok' : 'info'
      )
      void refreshAccounts()
    } catch (error) {
      const message = `Could not queue into "${target.label}": ${errText(error)}`
      addLog(message, 'error')
      pushToast(message, 'error')
    }
  }

  const scanLinkedFolder = useCallback(async () => {
    if (!currentAccount?.sourceFolder) return
    try {
      const videos = await window.api.videos.inspect([currentAccount.sourceFolder], {
        recursive: recursiveFolder
      })
      const known = new Set(jobsRef.current.map((job) => job.videoPath))
      const fresh = videos.filter((video) => !known.has(video.path))
      if (!fresh.length) {
        addLog('No new videos in linked folder')
        pushToast('No new videos in linked folder', 'info')
        return
      }
      addItems(fresh)
    } catch (e) {
      addLog(`Scan folder failed: ${errText(e)}`, 'error')
    }
  }, [addItems, addLog, currentAccount, pushToast, recursiveFolder])

  const toggleRecursiveFolder = useCallback(async () => {
    if (!currentAccount) return
    const next = !recursiveFolder
    try {
      if (currentAccount.recursiveFolder !== undefined) {
        const updated = await window.api.accounts.update({ id: currentAccount.id, patch: { recursiveFolder: next } })
        const list = accountsRef.current.map((a) => (a.id === updated.id ? updated : a))
        accountsRef.current = list
        setAccounts(list)
      } else {
        setSettings(await window.api.settings.set({ recursiveFolder: next }))
      }
    } catch (e) {
      addLog(`Could not save the subfolder setting: ${errText(e)}`, 'error')
    }
  }, [addLog, currentAccount, recursiveFolder])

  function applyBulk(timestamps: string[]) {
    let index = 0
    commit(
      jobsRef.current.map((job): Job => {
        if (!isRunnableJob(job)) return job
        if (job.draft || job.visibility === 'private') return { ...job, schedule: null }
        const iso = timestamps[index++]
        return iso ? { ...job, schedule: iso } : job
      })
    )
    setBulkOpen(false)
    addLog(`Applied ${timestamps.length} schedule slot(s) to pending jobs`)
    pushToast(`Scheduled ${timestamps.length} video${timestamps.length === 1 ? '' : 's'}`, 'ok')
  }

  const retryFailed = useCallback(() => {
    const failed = jobsRef.current.filter((j) => j.status === 'failed').length
    if (!failed) {
      addLog('No failed jobs to retry')
      return
    }
    commit(jobsRef.current.map((job): Job => (job.status === 'failed' ? { ...job, status: 'pending', error: undefined, screenshot: undefined } : job)))
    setStartError(null)
    setStartOpen(true)
  }, [addLog, commit])

  const clearFinished = useCallback(() => {
    const current = jobsRef.current
    const next = current.filter((j) => j.status !== 'done' && j.status !== 'skipped')
    const removed = current.length - next.length
    if (!removed) {
      addLog('Nothing finished to clear')
      pushToast('Nothing to clear', 'info')
      return
    }
    commit(next)
    addLog(`Removed ${removed} finished row(s)`)
    pushToast(`Cleared ${removed} completed row${removed === 1 ? '' : 's'}`, 'ok')
  }, [addLog, commit, pushToast])

  const requeue = useCallback(
    (job: Job) => {
      commit(
        jobsRef.current.map((item): Job =>
          item.id === job.id ? { ...item, status: 'pending', error: undefined, screenshot: undefined } : item
        )
      )
      addLog(`Re-queued ${baseName(job.videoPath)}`)
      pushToast(`Moved "${baseName(job.videoPath)}" back to the queue`, 'ok')
      setWorkspaceTab('queue')
    },
    [addLog, commit, pushToast]
  )

  const signIn = useCallback(async (): Promise<boolean> => {
    if (!currentAccount) return false
    setBusy(true)
    addLog(`Opening a browser window to sign in ${currentAccount.label}…`)
    try {
      const result = await window.api.auth.login(currentAccount.id)
      addLog(result.message, result.ok ? 'info' : 'error')
      pushToast(result.message, result.ok ? 'ok' : 'error')
      await refreshAccounts()
      return result.ok
    } catch (e) {
      const message = `Sign in failed: ${errText(e)}`
      addLog(message, 'error')
      pushToast(message, 'error')
      return false
    } finally {
      setBusy(false)
    }
  }, [addLog, currentAccount, pushToast, refreshAccounts])

  const exportCookies = useCallback(async () => {
    if (!currentAccount) return
    try {
      const result = await window.api.auth.exportCookies(currentAccount.id)
      if (result.path) pushToast(`Exported cookies to ${result.path}`, 'ok')
      else pushToast('Cookie export cancelled or failed', 'error')
    } catch (e) {
      pushToast(`Export failed: ${errText(e)}`, 'error')
    }
  }, [currentAccount, pushToast])

  async function startQueue() {
    if (!currentAccount) return
    setBusy(true)
    setStartError(null)
    try {
      // Pass the full queue: runQueue skips finished rows, and the IPC call persists what it receives.
      const result = await window.api.queue.start({ accountId: currentAccount.id, jobs, headed })
      if (result.started) {
        setRunningAccounts((prev) => new Set(prev).add(currentAccount.id))
        setStartOpen(false)
        addLog(`Started ${runnableJobs.length} job(s) for ${currentAccount.label}${headed ? ' with a visible browser' : ''}`)
        pushToast(`Queue started (${runnableJobs.length} job${runnableJobs.length === 1 ? '' : 's'})`, 'ok')
      } else {
        const message = result.error ?? 'Could not start the queue'
        setStartError(message)
        addLog(message, 'error')
        pushToast(message, 'error')
      }
    } catch (e) {
      const message = errText(e)
      setStartError(message)
      addLog(message, 'error')
      pushToast(message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function stopQueue() {
    if (!currentAccount) return
    const id = currentAccount.id
    setBusy(true)
    try {
      const result = await window.api.queue.stop(id)
      const message = result.stopped ? 'Stop requested — the in-flight job will finish' : 'Nothing to stop'
      if (result.stopped) {
        // Keep it "running" until main reports the in-flight job settled, so Run
        // stays disabled while the upload still holds the account lock.
        setStoppingAccounts((prev) => new Set(prev).add(id))
      } else {
        setRunningAccounts((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        setStoppingAccounts((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
      addLog(message)
      pushToast(message, result.stopped ? 'ok' : 'info')
    } catch (e) {
      const message = `Stop failed: ${errText(e)}`
      addLog(message, 'error')
      pushToast(message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function runAccount(id: string) {
    const label = labelOf(id)
    setBusy(true)
    try {
      const list = await window.api.queue.load(id)
      const runnable = list.filter(isRunnableJob)
      if (!runnable.length) {
        pushToast(`No runnable videos for "${label}"`, 'info')
        return
      }
      const result = await window.api.queue.start({ accountId: id, jobs: list, headed })
      if (result.started) {
        setRunningAccounts((prev) => new Set(prev).add(id))
        addLog(`Started ${runnable.length} job(s) for ${label}`)
        pushToast(`Queue started for "${label}"`, 'ok')
      } else {
        pushToast(result.error ?? 'Could not start the queue', 'error')
      }
    } catch (e) {
      addLog(`Start failed: ${errText(e)}`, 'error')
      pushToast(`Start failed: ${errText(e)}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function stopAccount(id: string) {
    try {
      const result = await window.api.queue.stop(id)
      if (result.stopped) {
        setStoppingAccounts((prev) => new Set(prev).add(id))
      } else {
        setRunningAccounts((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        setStoppingAccounts((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
      pushToast(result.stopped ? `Stopping "${labelOf(id)}"` : 'Nothing to stop', result.stopped ? 'ok' : 'info')
    } catch (e) {
      pushToast(`Stop failed: ${errText(e)}`, 'error')
    }
  }

  /** Removes an account's slot from the Run All batch; it never started. */
  const cancelQueued = useCallback(
    async (id: string) => {
      try {
        const result = await window.api.queue.stop(id)
        await refreshAccounts()
        pushToast(
          result.stopped ? `Cancelled the queued run for "${labelOf(id)}"` : 'Nothing to cancel',
          result.stopped ? 'ok' : 'info'
        )
      } catch (e) {
        pushToast(`Cancel failed: ${errText(e)}`, 'error')
      }
    },
    [labelOf, pushToast, refreshAccounts]
  )

  /** Re-runs one failed row with a visible browser, leaving the rest of the queue alone. */
  const retryVisible = useCallback(
    async (id: string) => {
      const account = accountIdRef.current
      const target = jobsRef.current.find((job) => job.id === id)
      if (!account || !target) return
      // `runQueue` closes the browser as soon as ensureAuthenticated fails, so a
      // captcha/login failure must be solved in the dedicated login window first.
      if (isAuthFailure(target.error)) {
        const signedIn = await signIn()
        if (!signedIn) {
          const message = 'Sign in did not complete — the video was not retried'
          addLog(message, 'error')
          pushToast(message, 'error')
          return
        }
      }
      // The row may have been removed while the login window was open.
      if (!jobsRef.current.some((job) => job.id === id)) return
      const next = jobsRef.current.map((job): Job =>
        job.id === id ? { ...job, status: 'pending', error: undefined, screenshot: undefined } : job
      )
      commit(next)
      // queue.start persists immediately; drop the debounced save so it cannot
      // write a stale snapshot over the run's own transitions.
      window.clearTimeout(saveTimer.current)
      setBusy(true)
      try {
        const result = await window.api.queue.start({ accountId: account, jobs: next, headed: true, jobIds: [id] })
        if (!result.started) {
          // put the failure message and screenshot back before reporting
          commit(jobsRef.current.map((job) => (job.id === id ? target : job)))
          const message = result.error ?? 'Could not start the retry'
          addLog(message, 'error')
          pushToast(message, 'error')
          return
        }
        setRunningAccounts((prev) => new Set(prev).add(account))
        setStoppingAccounts((prev) => {
          const remaining = new Set(prev)
          remaining.delete(account)
          return remaining
        })
        addLog(`Retrying ${baseName(target.videoPath)} with a visible browser`)
        pushToast('Retrying with a visible browser', 'ok')
      } catch (e) {
        const message = `Retry failed: ${errText(e)}`
        addLog(message, 'error')
        pushToast(message, 'error')
      } finally {
        setBusy(false)
      }
    },
    [addLog, commit, pushToast, signIn]
  )

  const openImport = useCallback((account?: AccountSummary) => {
    if (!account) return
    setImportAccount(account)
  }, [])

  /** Rows pass their id; the job itself lives in the ref to keep the callback stable. */
  const openCopy = useCallback((ids: string[]) => {
    const selected = jobsRef.current.filter((item) => ids.includes(item.id))
    if (selected.length) setCopyJobs(selected)
  }, [])

  async function copyToAccounts(accountIds: string[], keepSchedule: boolean) {
    const source = copyJobs
    if (!source) return
    try {
      let copied = 0
      for (const id of accountIds) {
        const target = accountsRef.current.find((a) => a.id === id)
        if (!target) continue
        const jobs = source.map((job) => {
          const base = newJob(job.videoPath, job.description, accountDefaults(target), job.hasSidecar)
          const copy: Job = {
            ...base,
            description: job.description,
            visibility: job.visibility,
            draft: job.draft,
            aiLabel: job.aiLabel,
            comment: job.comment,
            duet: job.duet,
            stitch: job.stitch,
            schedule: keepSchedule ? job.schedule : null
          }
          return copy
        })
        const result = await window.api.queue.append({ accountId: id, jobs })
        copied += result.added
      }
      addLog(`Copied ${source.length} video(s) to ${accountIds.length} account(s)`)
      pushToast(
        copied
          ? `Copied to ${accountIds.length} account${accountIds.length === 1 ? '' : 's'}`
          : 'Already queued on the selected accounts',
        copied ? 'ok' : 'info'
      )
      setCopyJobs(null)
      await refreshAccounts()
    } catch (e) {
      const message = `Copy failed: ${errText(e)}`
      addLog(message, 'error')
      pushToast(message, 'error')
    }
  }

  async function syncLibrary(maxItems?: number) {
    if (!currentAccount || syncing) return
    const id = currentAccount.id
    setSyncing(true)
    try {
      const result = await window.api.library.sync(id, maxItems)
      if (result.library) {
        setLibrary(result.library)
        setLibraryFor(id)
        setLibraryHasMore(Boolean(result.hasMore))
      }
      addLog(`${labelOf(id)}: ${result.message}`, result.ok ? 'info' : 'error')
      pushToast(result.message, result.ok ? 'ok' : result.locked ? 'info' : 'error')
      if (result.ok) await refreshAccounts()
    } catch (e) {
      const message = `Library sync failed: ${errText(e)}`
      addLog(message, 'error')
      pushToast(message, 'error')
    } finally {
      setSyncing(false)
    }
  }

  async function copyLog() {
    const text = logs.map((line) => `${line.ts}  ${line.message}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      pushToast('Log copied to clipboard', 'ok')
    } catch (e) {
      addLog(`Copy failed: ${errText(e)}`, 'error')
    }
  }

  const pickTheme = useCallback(
    async (next: ThemeMode) => {
      try {
        setSettings(await window.api.settings.set({ theme: next }))
      } catch (e) {
        addLog(`Could not save the theme: ${errText(e)}`, 'error')
      }
    },
    [addLog]
  )

  /** Esc / × / Skip setup: stop nagging on the next launch. */
  const closeWizard = useCallback(async () => {
    setWizardOpen(false)
    try {
      setSettings(await window.api.settings.set({ onboardingCompleted: true }))
    } catch (e) {
      addLog(`Could not save onboarding state: ${errText(e)}`, 'error')
    }
    pushToast('You can re-run the setup wizard anytime from Settings.', 'info')
  }, [addLog, pushToast])

  const openAdd = useCallback(() => {
    setNewLabel('')
    setAddOpen(true)
  }, [])

  async function addAccount(e: FormEvent) {
    e.preventDefault()
    const label = newLabel.trim()
    if (!label) return
    setFormBusy(true)
    try {
      const account = await window.api.accounts.add({ label })
      await refreshAccounts()
      setAccountId(account.id)
      setOverview(false)
      setAddOpen(false)
      pushToast(`Added "${label}"`, 'ok')
    } catch (error) {
      const message = `Add account failed: ${errText(error)}`
      addLog(message, 'error')
      pushToast(message, 'error')
    } finally {
      setFormBusy(false)
    }
  }

  async function removeAccount() {
    if (!currentAccount) return
    const label = currentAccount.label
    setFormBusy(true)
    try {
      const result = await window.api.accounts.remove(currentAccount.id)
      if (!result.ok) throw new Error(`Could not remove "${label}"`)
      setDeleteOpen(false)
      await refreshAccounts()
      pushToast(`Removed "${label}"`, 'ok')
    } catch (error) {
      const message = `Remove failed: ${errText(error)}`
      addLog(message, 'error')
      pushToast(message, 'error')
    } finally {
      setFormBusy(false)
    }
  }

  const activeJobs = useMemo(() => jobs.filter(isActiveJob), [jobs])
  const runnableJobs = useMemo(() => jobs.filter(isRunnableJob), [jobs])
  const completedJobs = useMemo(() => jobs.filter((job) => job.status === 'done' || job.status === 'skipped'), [jobs])
  const schedulableCount = useMemo(
    () => runnableJobs.filter((job) => !job.draft && job.visibility !== 'private').length,
    [runnableJobs]
  )

  const visibleAccounts = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return accounts
    return accounts.filter((account) => {
      const haystack = [account.label, account.handle, account.group].filter(Boolean).join(' ').toLowerCase()
      return haystack.includes(query)
    })
  }, [accounts, filter])

  const modalOpen = Boolean(
    addOpen ||
      editAccount ||
      deleteOpen ||
      importAccount ||
      bulkOpen ||
      startOpen ||
      settingsOpen ||
      wizardOpen ||
      helpOpen ||
      browserHelp ||
      copyJobs
  )

  // Native menu actions. A modal that is already open owns the screen, so the
  // menu only replaces Help (the same rule the keyboard shortcuts follow).
  useEffect(() => {
    return window.api.events.onMenuAction((action) => {
      if (action === 'open-help') {
        if (!modalOpen) openHelp('quick')
        return
      }
      if (modalOpen && !helpOpen) return
      setHelpOpen(false)
      // A full modal left open behind Help would stack on the incoming one.
      setEditAccount(null)
      setCopyJobs(null)
      setBulkOpen(false)
      if (action === 'open-wizard') setWizardOpen(true)
      else setSettingsOpen(true)
    })
  }, [helpOpen, modalOpen, openHelp])

  // Lazy-load the cached TikTok library when its tab opens.
  useEffect(() => {
    setLibrary(null)
    setLibraryFor('')
    if (overview || workspaceTab !== 'library' || !accountId) return
    let alive = true
    void window.api.library
      .load(accountId)
      .then((loaded) => {
        if (!alive) return
        setLibrary(loaded ?? null)
        setLibraryHasMore(Boolean(loaded?.hasMore))
        setLibraryFor(accountId)
      })
      .catch((e: unknown) => {
        if (alive) addLog(`Could not load the TikTok library: ${errText(e)}`, 'error')
      })
    return () => {
      alive = false
    }
  }, [accountId, overview, workspaceTab, addLog])

  const accountDragOver = useCallback((id: string) => {
    setDragOver(false)
    setDropTarget(id)
  }, [])

  const accountDragLeave = useCallback((id: string) => {
    setDropTarget((current) => (current === id ? null : current))
  }, [])

  const openAccount = useCallback((id: string) => {
    setOverview(false)
    setAccountId(id)
  }, [])

  const selectAccount = useCallback(
    (id: string) => {
      openAccount(id)
      setWorkspaceTab('queue')
    },
    [openAccount]
  )

  // Cmd/Ctrl + 0 opens the overview, Cmd/Ctrl + 1..9 the visible accounts.
  const shortcuts = useMemo(() => {
    const map: Record<string, () => void> = {
      f1: () => openHelp('quick'),
      'mod+/': () => openHelp('quick'),
      'mod+0': () => setOverview(true),
      'mod+,': () => setSettingsOpen(true),
      'mod+l': () => setLogOpen((open) => !open)
    }
    visibleAccounts.slice(0, 9).forEach((account, index) => {
      map[`mod+${index + 1}`] = () => selectAccount(account.id)
    })
    // Workspace actions only make sense with an account open.
    if (currentAccount && !overview) {
      map['mod+o'] = () => void addVideos()
      map['mod+shift+o'] = () => void addFolder()
      if (schedulableCount) map['mod+b'] = () => setBulkOpen(true)
      if (runnableJobs.length) {
        map['mod+enter'] = () => {
          setStartError(null)
          setStartOpen(true)
        }
      }
    }
    return map
  }, [
    addFolder,
    addVideos,
    currentAccount,
    openHelp,
    overview,
    runnableJobs.length,
    schedulableCount,
    selectAccount,
    visibleAccounts
  ])
  useKeyboardShortcuts({ bindings: shortcuts, enabled: !modalOpen })

  const scheduledCount = runnableJobs.filter((j) => j.schedule).length
  const signedOut = Boolean(currentAccount && !currentAccount.signedIn)
  const libraryCount = libraryFor === accountId && library ? library.items.length : null
  const progressTotal = activeJobs.length + completedJobs.length
  const progressPct = progressTotal ? Math.max(4, Math.round((completedJobs.length / progressTotal) * 100)) : 0

  if (!settings) {
    return (
      <div className="shell">
        <div
          className="loading"
          style={{ gridColumn: '1 / -1', display: 'grid', placeItems: 'center', color: 'var(--muted)', fontSize: 13 }}
        >
          Loading…
        </div>
      </div>
    )
  }

  const logDrawer = (
    <LogDrawer
      logs={logs}
      open={logOpen}
      running={runningAccounts.size > 0}
      onToggle={() => setLogOpen((v) => !v)}
      onClear={() => setLogs([])}
      onCopy={() => void copyLog()}
    />
  )

  const libraryView = currentAccount ? (
    <TikTokLibraryView
      key={currentAccount.id}
      account={currentAccount}
      library={libraryFor === accountId ? library : null}
      syncing={syncing}
      onSync={() => void syncLibrary()}
      hasMore={libraryFor === accountId && libraryHasMore}
      onLoadMore={() => void syncLibrary(((libraryFor === accountId ? library?.items.length : 0) ?? 0) + 50)}
      onSignIn={() => void signIn()}
      onImportCookies={() => openImport(currentAccount)}
    />
  ) : (
    <div className="empty-card">
      <h2>No account selected</h2>
      <p>Pick an account in the sidebar to see its TikTok library.</p>
    </div>
  )

  return (
    <div
      className="shell"
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setDragOver(false)
          setDropTarget(null)
        }
      }}
      onDrop={(e) => void handleDrop(e)}
    >
      <Sidebar
        accounts={accounts}
        visibleAccounts={visibleAccounts}
        account={currentAccount}
        accountId={accountId}
        overview={overview}
        runningAccounts={runningAccounts}
        dropTarget={dropTarget}
        filter={filter}
        theme={theme}
        busy={busy}
        onFilter={setFilter}
        onSelect={openAccount}
        onOverview={() => setOverview(true)}
        onAdd={openAdd}
        onAccountDragOver={accountDragOver}
        onAccountDragLeave={accountDragLeave}
        onAccountDrop={(e, account) => void dropOnAccount(e, account)}
        onCancelQueued={cancelQueued}
        onSignIn={() => void signIn()}
        onImport={() => openImport(currentAccount)}
        onExport={() => void exportCookies()}
        onEdit={() => setEditAccount(currentAccount ?? null)}
        onDelete={() => setDeleteOpen(true)}
        onTheme={(next) => void pickTheme(next)}
        onSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => openHelp('quick')}
      />

      <main className="workspace">
        {!accounts.length ? (
          <div className="empty-card">
            <h2>Create your first account</h2>
            <p>Each account gets its own browser profile, cookies and upload queue. Add one to start scheduling.</p>
            <button type="button" className="btn primary" onClick={openAdd}>
              <PlusIcon />
              Add Account
            </button>
          </div>
        ) : overview ? (
          <AccountsOverview
            accounts={accounts}
            runningAccounts={runningAccounts}
            headed={headed}
            onOpen={openAccount}
            onEdit={(account) => setEditAccount(account)}
            onCookies={(account) => openImport(account)}
            onRun={(id) => void runAccount(id)}
            onStop={(id) => void stopAccount(id)}
            onCancelQueued={cancelQueued}
            onChanged={() => void refreshAccounts()}
            onNotify={pushToast}
            stoppingAccounts={stoppingAccounts}
          />
        ) : (
          <>
            <header className="workspace-header">
              <h2>{currentAccount?.label ?? 'No account'}</h2>
              <AccountChip
                account={currentAccount}
                checking={authChecking}
                onClick={currentAccount ? () => void refreshSession(currentAccount.id) : undefined}
              />
              <span className="spacer" />
              <label className="header-toggle">
                Show browser
                <ToggleSwitch checked={headed} onChange={setHeaded} label="Show browser" />
              </label>
              {isCurrentRunning ? (
                <button type="button" className="btn danger" onClick={() => void stopQueue()} disabled={busy || isCurrentStopping}>
                  <StopIcon />
                  {isCurrentStopping ? 'Stopping…' : 'Stop'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setStartError(null)
                    setStartOpen(true)
                  }}
                  disabled={!currentAccount || !runnableJobs.length || busy}
                >
                  <PlayIcon />
                  {runnableJobs.length ? `Run (${runnableJobs.length})` : 'Run'}
                </button>
              )}
            </header>

            {isCurrentRunning ? (
              <div className="run-progress">
                <div
                  className="run-progress-fill"
                  style={completedJobs.length > 0 ? { width: `${progressPct}%`, animation: 'none' } : undefined}
                />
              </div>
            ) : null}

            <QueueWorkspace
              tab={workspaceTab}
              onTab={setWorkspaceTab}
              activeJobs={activeJobs}
              completedJobs={completedJobs}
              scheduledCount={scheduledCount}
              libraryCount={libraryCount}
              account={currentAccount}
              maxScheduleDays={maxScheduleDays}
              recursiveFolder={recursiveFolder}
              schedulableCount={schedulableCount}
              showSignedOutBanner={signedOut && !signedOutDismissed}
              onDismissSignedOut={() => setSignedOutDismissed(true)}
              onCopyToAccounts={accounts.length > 1 ? openCopy : undefined}
              onChangeJob={updateJob}
              onRemoveJob={removeJob}
              onMoveJob={moveJob}
              onFixSchedules={fixSchedules}
              onRequeue={requeue}
              onClearFinished={clearFinished}
              onAddVideos={() => void addVideos()}
              onAddFolder={() => void addFolder()}
              onToggleSubfolders={() => void toggleRecursiveFolder()}
              onScanFolder={() => void scanLinkedFolder()}
              onBulkSchedule={() => setBulkOpen(true)}
              onRetryFailed={retryFailed}
              onRetryVisible={retryVisible}
              onSignIn={() => void signIn()}
              onImportCookies={() => openImport(currentAccount)}
            >
              {libraryView}
            </QueueWorkspace>

            {logDrawer}
          </>
        )}

        {!accounts.length || overview ? logDrawer : null}
      </main>

      {dragOver ? (
        <div className="drop-overlay">
          <div className="drop-card">Drop videos or a folder</div>
        </div>
      ) : null}

      {addOpen ? (
        <Modal
          title="Add account"
          subtitle="Creates a new browser profile with its own cookies and queue."
          size="sm"
          onClose={() => setAddOpen(false)}
          footer={
            <>
              <span className="spacer" />
              <button type="button" className="btn ghost" onClick={() => setAddOpen(false)} disabled={formBusy}>
                Cancel
              </button>
              <button type="submit" form="add-account" className="btn primary" disabled={!newLabel.trim() || formBusy}>
                {formBusy ? 'Adding…' : 'Add account'}
              </button>
            </>
          }
        >
          <form id="add-account" className="field" onSubmit={(e) => void addAccount(e)}>
            <label className="field-label" htmlFor="account-name">
              Account name
            </label>
            <input
              id="account-name"
              type="text"
              value={newLabel}
              placeholder="e.g. Brand Main"
              autoFocus
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </form>
        </Modal>
      ) : null}

      {editAccount ? (
        <AccountSettingsModal
          account={editAccount}
          onClose={() => setEditAccount(null)}
          onOpenHelp={openHelp}
          onSaved={(next) => {
            setEditAccount(null)
            const list = accountsRef.current.map((a) => (a.id === next.id ? next : a))
            accountsRef.current = list
            setAccounts(list)
            void refreshAccounts()
            addLog(`Saved settings for ${next.label}`)
            pushToast(`Saved "${next.label}"`, 'ok')
          }}
        />
      ) : null}

      {deleteOpen && currentAccount ? (
        <ConfirmDialog
          title={`Remove "${currentAccount.label}"?`}
          description="Its browser profile, cookies and upload queue are deleted from this computer. This cannot be undone."
          confirmLabel="Delete"
          danger
          busy={formBusy}
          onConfirm={() => void removeAccount()}
          onCancel={() => setDeleteOpen(false)}
        />
      ) : null}

      {importAccount ? (
        <ImportCookiesModal
          account={importAccount}
          onClose={() => setImportAccount(null)}
          onImported={(result) => {
            pushToast(result.message, result.signedIn ? 'ok' : 'info')
            void refreshAccounts()
          }}
        />
      ) : null}

      {bulkOpen ? (
        <BulkModal
          count={schedulableCount}
          accountId={currentAccount?.id}
          defaultEvery={currentAccount?.defaults?.bulkEvery}
          defaultJitter={currentAccount?.defaults?.bulkJitter}
          defaultWindow={currentAccount?.defaults?.bulkWindow}
          onClose={() => setBulkOpen(false)}
          onOpenHelp={openHelp}
          onApply={applyBulk}
        />
      ) : null}

      {startOpen ? (
        <ConfirmModal
          account={currentAccount}
          jobs={runnableJobs}
          headed={headed}
          busy={busy}
          maxScheduleDays={maxScheduleDays}
          error={startError}
          onFixSchedules={fixSchedules}
          onClose={() => {
            setStartOpen(false)
            setStartError(null)
          }}
          onStart={() => void startQueue()}
        />
      ) : null}

      {copyJobs ? (
        <CopyToAccountsModal
          jobs={copyJobs}
          accounts={accounts}
          currentAccountId={accountId}
          onClose={() => setCopyJobs(null)}
          onCopy={(accountIds, keepSchedule) => void copyToAccounts(accountIds, keepSchedule)}
        />
      ) : null}

      {browserHelp ? (
        <BrowserHelpModal
          onClose={() => setBrowserHelp(false)}
          onGetChrome={() => {
            void window.api.openExternal('https://www.google.com/chrome/')
            setBrowserHelp(false)
          }}
          onChooseBrowser={() => {
            setBrowserHelp(false)
            setSettingsOpen(true)
          }}
        />
      ) : null}

      {wizardOpen ? (
        <OnboardingWizard
          settings={settings}
          accounts={accounts}
          onSettings={(next) => {
            setSettings(next)
            setHeaded(!next.headless)
          }}
          onAccount={(account) => {
            setAccountId(account.id)
            setOverview(false)
            void refreshAccounts()
          }}
          onClose={() => void closeWizard()}
          onFinish={(action) => {
            setWizardOpen(false)
            if (action === 'videos') void addVideos()
            else if (action === 'folder') void addFolder()
          }}
        />
      ) : null}

      {settingsOpen ? (
        <SettingsModal
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          onRunWizard={() => {
            setSettingsOpen(false)
            setWizardOpen(true)
          }}
          onSaved={(next) => {
            setSettings(next)
            setSettingsOpen(false)
            setHeaded(!next.headless)
            addLog('Settings saved')
            pushToast('Settings saved', 'ok')
          }}
        />
      ) : null}

      {/* last in the tree so it stacks above the edit dialog that opened it */}
      {helpOpen ? (
        <HelpModal
          initialTab={helpTab}
          onClose={() => setHelpOpen(false)}
          onOpenSettings={() => {
            setHelpOpen(false)
            setSettingsOpen(true)
          }}
          onOpenDataFolder={() => void window.api.system.openDataDir()}
          onRunWizard={() => {
            setHelpOpen(false)
            setWizardOpen(true)
          }}
        />
      ) : null}

      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((toast) => toast.id !== id))} />
    </div>
  )
}
