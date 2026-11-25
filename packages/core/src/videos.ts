import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

import type { VideoItem } from './types'
import { isSupportedVideo } from './uploader/upload'

/** `23-01-01_abcdefghijk_my dance.mp4` -> `my dance` */
const RENDER_PREFIX = /^\d{2}-\d{2}-\d{2}_[\w-]{11}_/

export function filenameTitle(videoPath: string): string {
  return basename(videoPath, extname(videoPath)).replace(RENDER_PREFIX, '').replace(/_/g, ' ').trim()
}

/** The `<video>.txt` sidecar title, or null when there is none. */
export function sidecarTitle(videoPath: string): string | null {
  const sidecar = videoPath.slice(0, videoPath.length - extname(videoPath).length) + '.txt'
  try {
    return readFileSync(sidecar, 'utf8').trim() || null
  } catch {
    return null
  }
}

/** The `.txt` sidecar title when present, else the cleaned-up filename. */
export function defaultCaption(videoPath: string): {
  caption: string
  source: 'sidecar' | 'filename'
} {
  const sidecar = sidecarTitle(videoPath)
  if (sidecar !== null) return { caption: sidecar, source: 'sidecar' }
  return { caption: filenameTitle(videoPath), source: 'filename' }
}

/** One video as a queue item; null when it is missing, unreadable, empty or unsupported. */
export function inspectVideo(videoPath: string): VideoItem | null {
  if (!isSupportedVideo(videoPath)) return null
  let stats
  try {
    stats = statSync(videoPath)
  } catch {
    return null
  }
  if (!stats.isFile() || stats.size === 0) return null
  const { caption, source } = defaultCaption(videoPath)
  return {
    path: videoPath,
    title: caption,
    size: stats.size,
    mtimeMs: stats.mtimeMs,
    hasSidecar: source === 'sidecar'
  }
}

export interface ListVideosOptions {
  recursive?: boolean
}

/** Supported videos inside `directory` (direct children by default; set `recursive: true` for subfolders). */
export function listVideos(directory: string, options: ListVideosOptions = {}): VideoItem[] {
  const recursive = Boolean(options.recursive)
  const items: VideoItem[] = []
  const visited = new Set<string>()

  const walk = (dir: string): void => {
    let real: string
    try {
      real = realpathSync(dir)
    } catch {
      return
    }
    if (visited.has(real)) return
    visited.add(real)

    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue
      const fullPath = join(dir, entry.name)

      if (entry.isDirectory()) {
        if (recursive) walk(fullPath)
        continue
      }

      if (entry.isSymbolicLink()) {
        try {
          const stats = statSync(fullPath)
          if (stats.isDirectory()) {
            if (recursive) walk(fullPath)
            continue
          }
        } catch {
          // broken symlink or unreadable target
          continue
        }
      }

      if (!entry.isFile() && !entry.isSymbolicLink()) continue
      const video = inspectVideo(fullPath)
      if (video) items.push(video)
    }
  }

  walk(directory)
  return items.sort((a, b) => a.path.localeCompare(b.path))
}

export { isSupportedVideo, RENDER_PREFIX }
