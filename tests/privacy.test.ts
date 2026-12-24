import { describe, it, expect } from 'vitest'
import { detectCapability } from '../src/main/services/privacy'

describe('privacy capability detection', () => {
  it('returns a status consistent with the current platform', () => {
    const cap = detectCapability()
    expect(['supported', 'limited', 'unsupported', 'unverified']).toContain(cap.contentProtection)
    expect(cap.notes.length).toBeGreaterThan(0)
  })

  it('never reports "supported" on Linux (honest reporting)', () => {
    const cap = detectCapability()
    if (cap.platform === 'linux') {
      expect(cap.contentProtection).not.toBe('supported')
    }
  })

  it('overlay protection matches content protection capability', () => {
    const cap = detectCapability()
    expect(cap.overlayProtected).toBe(cap.contentProtection)
  })
})
