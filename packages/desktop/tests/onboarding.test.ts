import { describe, expect, it } from 'vitest'

import { shouldShowWizard } from '../src/renderer/src/utils'

const account = { id: 'main' }

describe('shouldShowWizard', () => {
  it('opens on a fresh install with no accounts', () => {
    expect(shouldShowWizard([], {})).toEqual({ open: true, migrate: false })
    expect(shouldShowWizard([], { onboardingCompleted: false })).toEqual({ open: true, migrate: false })
  })

  it('marks an existing install complete without opening', () => {
    expect(shouldShowWizard([account], {})).toEqual({ open: false, migrate: true })
    expect(shouldShowWizard([account], { onboardingCompleted: false })).toEqual({ open: false, migrate: false })
  })

  it('stays closed once onboarding is complete', () => {
    expect(shouldShowWizard([], { onboardingCompleted: true })).toEqual({ open: false, migrate: false })
    expect(shouldShowWizard([account], { onboardingCompleted: true })).toEqual({ open: false, migrate: false })
  })
})
