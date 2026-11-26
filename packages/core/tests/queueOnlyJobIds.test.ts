import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A real browser is not needed to prove which rows the run touches.
vi.mock('../src/uploader/browser', () => ({
  launchContext: async () => ({ context: {}, page: {}, close: async () => {} })
}))
vi.mock('../src/uploader/auth', () => ({
  AuthError: class AuthError extends Error {},
  ensureAuthenticated: async () => {}
}))
vi.mock('../src/uploader/upload', () => ({
  uploadVideo: vi.fn(async () => {})
}))

import { createJob, loadQueue, runQueue, saveQueue } from '../src/queue'
import { uploadVideo } from '../src/uploader/upload'

let home: string
let previousHome: string | undefined

beforeEach(() => {
  previousHome = process.env.TIKTOK_UPLOADER_HOME
  home = mkdtempSync(join(tmpdir(), 'tiktok-queue-only-'))
  process.env.TIKTOK_UPLOADER_HOME = home
  vi.mocked(uploadVideo).mockClear()
})

afterEach(() => {
  if (previousHome === undefined) delete process.env.TIKTOK_UPLOADER_HOME
  else process.env.TIKTOK_UPLOADER_HOME = previousHome
  rmSync(home, { recursive: true, force: true })
})

describe('runQueue onlyJobIds', () => {
  it('stopping mid-run leaves the other row pending and the full queue persisted', async () => {
    const first = createJob({ videoPath: join(home, 'first.mp4') })
    const second = createJob({ videoPath: join(home, 'second.mp4') })
    writeFileSync(first.videoPath, 'video')
    writeFileSync(second.videoPath, 'video')
    saveQueue('main', [first, second])

    const result = await runQueue({
      accountId: 'main',
      jobs: [first, second],
      onlyJobIds: [first.id],
      shouldStop: () => true
    })

    expect(result.skipped).toBe(1)
    expect(first.status).toBe('skipped')
    expect(second.status).toBe('pending')
    // the stop sweep must not turn the row the run never touched into "skipped"
    expect(loadQueue('main')).toEqual([first, second])
  })

  it('a normal completion uploads only the selected row and leaves the other pending', async () => {
    const first = createJob({ videoPath: join(home, 'first.mp4') })
    const second = createJob({ videoPath: join(home, 'second.mp4') })
    writeFileSync(first.videoPath, 'video')
    writeFileSync(second.videoPath, 'video')
    saveQueue('main', [first, second])

    const result = await runQueue({
      accountId: 'main',
      jobs: [first, second],
      onlyJobIds: [first.id]
    })

    expect(result).toMatchObject({ done: 1, failed: 0, skipped: 0 })
    expect(vi.mocked(uploadVideo)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(uploadVideo).mock.calls[0]?.[1]).toMatchObject({ videoPath: first.videoPath })
    expect(first.status).toBe('done')
    expect(second.status).toBe('pending')
    expect(loadQueue('main')).toEqual([first, second])
  })
})
