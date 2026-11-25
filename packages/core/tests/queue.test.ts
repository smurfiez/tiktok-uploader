import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { accountDir } from '../src/paths'
import { createJob, loadQueue, pruneFailureScreenshots, runQueue, saveQueue } from '../src/queue'
import type { Settings } from '../src/types'
import { BrowserNotFoundError } from '../src/uploader/browser'

let home: string
let previousHome: string | undefined

const settings: Settings = {
  defaultAccount: 'main',
  headless: true,
  browserPath: '',
  maxScheduleDays: 10,
  visibility: 'friends',
  aiLabel: false
}

beforeEach(() => {
  previousHome = process.env.TIKTOK_UPLOADER_HOME
  home = mkdtempSync(join(tmpdir(), 'tiktok-queue-'))
  process.env.TIKTOK_UPLOADER_HOME = home
})

afterEach(() => {
  if (previousHome === undefined) delete process.env.TIKTOK_UPLOADER_HOME
  else process.env.TIKTOK_UPLOADER_HOME = previousHome
  rmSync(home, { recursive: true, force: true })
})

describe('loadQueue', () => {
  it('returns [] when the file is missing', () => {
    expect(loadQueue('main')).toEqual([])
  })
})

describe('saveQueue', () => {
  it('round-trips jobs through queue.json', () => {
    const jobs = [
      createJob({ videoPath: '/tmp/a.mp4', description: 'first' }, settings),
      createJob({ videoPath: '/tmp/b.mp4', schedule: '2026-12-01T18:00:00.000Z' }, settings)
    ]

    saveQueue('main', jobs)

    expect(loadQueue('main')).toEqual(jobs)
  })

  it('writes atomically and leaves no .tmp file behind', () => {
    saveQueue('main', [createJob({ videoPath: '/tmp/a.mp4' }, settings)])

    expect(readdirSync(accountDir('main'))).toEqual(['queue.json'])
  })

  it('overwrites an existing queue', () => {
    saveQueue('main', [createJob({ videoPath: '/tmp/a.mp4' }, settings)])
    saveQueue('main', [])

    expect(loadQueue('main')).toEqual([])
  })
})

describe('pruneFailureScreenshots', () => {
  it('keeps the newest 30 PNGs and unlinks the rest', () => {
    const dir = join(home, 'failures')
    mkdirSync(dir, { recursive: true })
    const base = Date.now() / 1000 - 3600
    for (let index = 0; index < 35; index++) {
      const file = join(dir, `shot-${String(index).padStart(2, '0')}.png`)
      writeFileSync(file, 'png')
      utimesSync(file, base + index, base + index)
    }

    pruneFailureScreenshots(dir)

    const remaining = readdirSync(dir).sort()
    expect(remaining).toHaveLength(30)
    expect(remaining[0]).toBe('shot-05.png')
    expect(remaining.at(-1)).toBe('shot-34.png')
  })

  it('is a no-op when the directory is missing', () => {
    expect(() => pruneFailureScreenshots(join(home, 'nope'))).not.toThrow()
  })
})

describe('runQueue', () => {
  it('fails a job whose video is missing before launching the browser', async () => {
    const job = createJob({ videoPath: join(home, 'missing.mp4') }, settings)

    const result = await runQueue({
      accountId: 'main',
      jobs: [job],
      browserPath: '/nonexistent/chrome-for-test'
    })

    expect(result.failed).toBe(1)
    expect(job.status).toBe('failed')
    expect(job.error).toContain('Video file not found on disk')
  })

  it('fails a zero-byte video instead of uploading it', async () => {
    const videoPath = join(home, 'empty.mp4')
    writeFileSync(videoPath, '')
    const job = createJob({ videoPath }, settings)

    const result = await runQueue({
      accountId: 'main',
      jobs: [job],
      browserPath: '/nonexistent/chrome-for-test'
    })

    expect(result.failed).toBe(1)
    expect(job.error).toContain('Video file is empty')
  })

  it('onlyJobIds runs the selected row and leaves the rest pending', async () => {
    const first = createJob({ videoPath: join(home, 'first.mp4') }, settings)
    const second = createJob({ videoPath: join(home, 'second.mp4') }, settings)
    saveQueue('main', [first, second])

    const result = await runQueue({
      accountId: 'main',
      jobs: [first, second],
      onlyJobIds: [first.id],
      browserPath: '/nonexistent/chrome-for-test'
    })

    expect(result.failed).toBe(1)
    expect(first.status).toBe('failed')
    expect(second.status).toBe('pending')
    // the full queue is still what lands on disk
    expect(loadQueue('main')).toEqual([first, second])
  })

  it('retries a stale running job instead of leaving it stranded', async () => {
    const videoPath = join(home, 'stale.mp4')
    writeFileSync(videoPath, 'video')
    // a crash can leave a job 'running'; the run loop retries it, so must pre-flight
    const job = { ...createJob({ videoPath }, settings), status: 'running' as const }

    const previousChrome = process.env.CHROME_PATH
    delete process.env.CHROME_PATH
    try {
      // reaching launchContext (and its error) proves pre-flight did not early-return
      await expect(
        runQueue({
          accountId: 'main',
          jobs: [job],
          browserPath: '/nonexistent/chrome-for-test'
        })
      ).rejects.toBeInstanceOf(BrowserNotFoundError)
    } finally {
      if (previousChrome === undefined) delete process.env.CHROME_PATH
      else process.env.CHROME_PATH = previousChrome
    }
  })
})

describe('createJob', () => {
  it('applies defaults and starts pending', () => {
    const job = createJob({ videoPath: '/tmp/clip.mp4' }, settings)

    expect(job.videoPath).toBe('/tmp/clip.mp4')
    expect(job.description).toBe('')
    expect(job.schedule).toBeNull()
    expect(job.visibility).toBe('friends')
    expect(job.draft).toBe(false)
    expect(job.aiLabel).toBe(false)
    expect(job.comment).toBe(true)
    expect(job.duet).toBe(true)
    expect(job.stitch).toBe(true)
    expect(job.status).toBe('pending')
    expect(job.id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('honours explicit overrides', () => {
    const job = createJob(
      {
        videoPath: '/tmp/clip.mp4',
        description: 'caption',
        schedule: '2026-12-01T18:00:00.000Z',
        visibility: 'private',
        draft: true,
        aiLabel: true
      },
      settings
    )

    expect(job.description).toBe('caption')
    expect(job.schedule).toBe('2026-12-01T18:00:00.000Z')
    expect(job.visibility).toBe('private')
    expect(job.draft).toBe(true)
    expect(job.aiLabel).toBe(true)
  })

  it('honours comment/duet/stitch overrides', () => {
    const job = createJob(
      { videoPath: '/tmp/clip.mp4', comment: false, duet: false, stitch: false },
      settings
    )
    expect(job.comment).toBe(false)
    expect(job.duet).toBe(false)
    expect(job.stitch).toBe(false)
  })
})
