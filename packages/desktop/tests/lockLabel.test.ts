import { describe, expect, it } from 'vitest'

import { lockLabel } from '../src/renderer/src/utils'

describe('lockLabel', () => {
  it('never claims the CLI when the desktop holds the lock', () => {
    expect(lockLabel('desktop')).toBe('Busy (sync/login)')
  })

  it('names the CLI for queue and doctor runs', () => {
    expect(lockLabel('queue')).toBe('Locked by CLI')
    expect(lockLabel('doctor')).toBe('Locked by CLI')
  })

  it('names any other holder', () => {
    expect(lockLabel('library-sync')).toBe('Locked by library-sync')
  })

  it('falls back when the source is unknown', () => {
    expect(lockLabel()).toBe('Locked by another process')
    expect(lockLabel('')).toBe('Locked by another process')
  })
})
