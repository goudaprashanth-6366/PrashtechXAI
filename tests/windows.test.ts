import { describe, it, expect } from 'vitest'
import {
  computeCapability,
  isWindows11,
  supportsExcludeFromCapture,
  windowsBuild
} from '../src/main/services/privacy'

describe('windows version detection', () => {
  it('parses the build number from os.release()', () => {
    expect(windowsBuild('10.0.22631')).toBe(22631)
    expect(windowsBuild('10.0.19045')).toBe(19045)
    expect(windowsBuild('garbage')).toBe(0)
  })
  it('identifies Windows 11 (build >= 22000)', () => {
    expect(isWindows11('10.0.22000')).toBe(true)
    expect(isWindows11('10.0.22631')).toBe(true)
    expect(isWindows11('10.0.19045')).toBe(false)
  })
  it('detects WDA_EXCLUDEFROMCAPTURE support (>= 19041)', () => {
    expect(supportsExcludeFromCapture('10.0.22631')).toBe(true)
    expect(supportsExcludeFromCapture('10.0.19041')).toBe(true)
    expect(supportsExcludeFromCapture('10.0.18363')).toBe(false)
  })
})

describe('windows capability computation', () => {
  it('reports supported on Windows 11', () => {
    const cap = computeCapability('win32', '10.0.22631', {})
    expect(cap.contentProtection).toBe('supported')
    expect(cap.overlayProtected).toBe('supported')
    expect(cap.notes.join(' ')).toMatch(/Windows 11/)
    expect(cap.notes.join(' ')).toMatch(/EXCLUDEFROMCAPTURE/)
  })
  it('reports supported on Windows 10 2004+', () => {
    expect(computeCapability('win32', '10.0.19041', {}).contentProtection).toBe('supported')
  })
  it('reports limited on older Windows 10', () => {
    const cap = computeCapability('win32', '10.0.18363', {})
    expect(cap.contentProtection).toBe('limited')
    expect(cap.notes.join(' ')).toMatch(/update windows/i)
  })
  it('never over-claims: still warns entire-screen capture is not guaranteed', () => {
    const cap = computeCapability('win32', '10.0.22631', {})
    expect(cap.notes.join(' ')).toMatch(/never guaranteed/i)
  })
  it('preserves honest Linux/Wayland reporting (regression)', () => {
    const cap = computeCapability('linux', '6.0.0', { WAYLAND_DISPLAY: 'wayland-0' })
    expect(cap.contentProtection).toBe('unsupported')
  })
  it('reports supported on macOS', () => {
    expect(computeCapability('darwin', '23.0.0', {}).contentProtection).toBe('supported')
  })
})
