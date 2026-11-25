import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { defaultCaption, filenameTitle, inspectVideo, isSupportedVideo, listVideos, sidecarTitle } from '../src/videos'

const dirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'tiktok-videos-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('filenameTitle', () => {
  it('strips the render prefix and turns underscores into spaces', () => {
    expect(filenameTitle('/tmp/23-01-01_abcdefghijk_my_dance_clip.mp4')).toBe('my dance clip')
  })

  it('keeps a filename without a render prefix', () => {
    expect(filenameTitle('/tmp/plain_video.mov')).toBe('plain video')
  })

  it('keeps dashes inside the title', () => {
    expect(filenameTitle('23-01-01_abcdefghijk_kpop-mix_2024.mp4')).toBe('kpop-mix 2024')
  })
})

describe('sidecarTitle', () => {
  it('uses the trimmed contents of the .txt sidecar', () => {
    const dir = tempDir()
    const video = join(dir, 'clip.mp4')
    writeFileSync(video, 'x')
    writeFileSync(join(dir, 'clip.txt'), '  Original Title  \n')

    expect(sidecarTitle(video)).toBe('Original Title')
  })

  it('returns null when the sidecar is missing or empty', () => {
    const dir = tempDir()
    expect(sidecarTitle(join(dir, 'plain.mov'))).toBeNull()

    const video = join(dir, 'empty.mp4')
    writeFileSync(join(dir, 'empty.txt'), '   \n')
    expect(sidecarTitle(video)).toBeNull()
  })
})

describe('listVideos', () => {
  it('prefers a .txt sidecar and flags hasSidecar', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'plain_video.mp4'), 'x')
    writeFileSync(join(dir, 'with_sidecar.mp4'), 'x')
    writeFileSync(join(dir, 'with_sidecar.txt'), 'Sidecar title\n')

    expect(listVideos(dir).map((video) => [video.title, video.hasSidecar])).toEqual([
      ['plain video', false],
      ['Sidecar title', true]
    ])
  })

  it('returns only non-empty supported files, sorted by path', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'a.mp4'), 'x')
    writeFileSync(join(dir, 'c.webm'), 'zzz')
    writeFileSync(join(dir, 'b.mov'), 'yy')
    writeFileSync(join(dir, 'd.MP4'), 'wwww')
    writeFileSync(join(dir, 'notes.txt'), 'not a video')
    writeFileSync(join(dir, 'empty.mp4'), '')
    writeFileSync(join(dir, '.hidden.mp4'), 'x')

    const videos = listVideos(dir)

    expect(videos.map((video) => video.path)).toEqual([
      join(dir, 'a.mp4'),
      join(dir, 'b.mov'),
      join(dir, 'c.webm'),
      join(dir, 'd.MP4')
    ])
    expect(videos[0].title).toBe('a')
    expect(videos[0].size).toBe(1)
    expect(videos[0].mtimeMs).toBeGreaterThan(0)
  })

  it('returns an empty list for a directory without videos', () => {
    expect(listVideos(tempDir())).toEqual([])
  })

  it('ignores nested videos unless recursion is requested', () => {
    const dir = tempDir()
    const nested = join(dir, 'clips')
    mkdirSync(nested)
    writeFileSync(join(dir, 'top.mp4'), 'x')
    writeFileSync(join(nested, 'deep.mp4'), 'y')

    expect(listVideos(dir).map((video) => video.path)).toEqual([join(dir, 'top.mp4')])
    expect(listVideos(dir, { recursive: false }).map((video) => video.path)).toEqual([
      join(dir, 'top.mp4')
    ])
  })

  it('finds nested videos when recursive', () => {
    const dir = tempDir()
    const nested = join(dir, 'clips', 'raw')
    mkdirSync(nested, { recursive: true })
    writeFileSync(join(dir, 'top.mp4'), 'x')
    writeFileSync(join(dir, 'clips', 'mid.mov'), 'y')
    writeFileSync(join(nested, 'deep.webm'), 'z')

    expect(listVideos(dir, { recursive: true }).map((video) => video.title)).toEqual([
      'mid',
      'deep',
      'top'
    ])
  })

  it('skips hidden files and hidden directories at any depth', () => {
    const dir = tempDir()
    mkdirSync(join(dir, '.git', 'objects'), { recursive: true })
    mkdirSync(join(dir, 'visible'))
    writeFileSync(join(dir, '.hidden.mp4'), 'x')
    writeFileSync(join(dir, '.git', 'objects', 'blob.mp4'), 'y')
    writeFileSync(join(dir, 'visible', '.hidden-inner.mp4'), 'z')
    writeFileSync(join(dir, 'visible', 'kept.mp4'), 'w')

    expect(listVideos(dir, { recursive: true }).map((video) => video.path)).toEqual([
      join(dir, 'visible', 'kept.mp4')
    ])
  })

  it('skips zero-byte videos in subfolders', () => {
    const dir = tempDir()
    mkdirSync(join(dir, 'nested'))
    writeFileSync(join(dir, 'nested', 'empty.mp4'), '')
    writeFileSync(join(dir, 'nested', 'real.mp4'), 'x')

    expect(listVideos(dir, { recursive: true }).map((video) => video.path)).toEqual([
      join(dir, 'nested', 'real.mp4')
    ])
  })
})

describe('defaultCaption', () => {
  it('prefers the .txt sidecar over the filename', () => {
    const dir = tempDir()
    const video = join(dir, '23-01-01_abcdefghijk_clip_name.mp4')
    writeFileSync(video, 'x')
    writeFileSync(join(dir, '23-01-01_abcdefghijk_clip_name.txt'), 'From the sidecar')

    expect(defaultCaption(video)).toEqual({ caption: 'From the sidecar', source: 'sidecar' })
  })

  it('falls back to the cleaned filename when there is no sidecar', () => {
    const dir = tempDir()
    const video = join(dir, '23-01-01_abcdefghijk_my_clip.mp4')
    writeFileSync(video, 'x')

    expect(defaultCaption(video)).toEqual({ caption: 'my clip', source: 'filename' })
  })
})

describe('inspectVideo', () => {
  it('populates size, mtime and hasSidecar from the sidecar', () => {
    const dir = tempDir()
    const video = join(dir, 'clip.mp4')
    writeFileSync(video, 'abcd')
    writeFileSync(join(dir, 'clip.txt'), 'Sidecar title')

    expect(inspectVideo(video)).toMatchObject({
      path: video,
      title: 'Sidecar title',
      size: 4,
      hasSidecar: true
    })
    expect(inspectVideo(video)?.mtimeMs).toBeGreaterThan(0)
  })

  it('uses the filename when there is no sidecar', () => {
    const dir = tempDir()
    const video = join(dir, 'plain_video.mov')
    writeFileSync(video, 'x')

    expect(inspectVideo(video)).toMatchObject({ title: 'plain video', hasSidecar: false })
  })

  it('accepts 3gp, 3g2 and gif', () => {
    const dir = tempDir()
    for (const ext of ['3gp', '3g2', 'gif']) {
      const video = join(dir, `clip.${ext}`)
      writeFileSync(video, 'x')
      expect(inspectVideo(video)?.title).toBe('clip')
    }
  })

  it('returns null for missing, unsupported, empty and directory paths', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'empty.mp4'), '')
    writeFileSync(join(dir, 'notes.txt'), 'x')

    expect(inspectVideo(join(dir, 'missing.mp4'))).toBeNull()
    expect(inspectVideo(join(dir, 'notes.txt'))).toBeNull()
    expect(inspectVideo(join(dir, 'empty.mp4'))).toBeNull()
    expect(inspectVideo(dir)).toBeNull()
  })
})

describe('isSupportedVideo', () => {
  it('rejects unsupported extensions', () => {
    expect(isSupportedVideo('clip.txt')).toBe(false)
    expect(isSupportedVideo('clip')).toBe(false)
  })

  it('accepts mp4 regardless of casing', () => {
    expect(isSupportedVideo('clip.mp4')).toBe(true)
    expect(isSupportedVideo('clip.MP4')).toBe(true)
    expect(isSupportedVideo('clip.mOv')).toBe(true)
  })
})
