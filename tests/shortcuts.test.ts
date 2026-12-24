import { describe, it, expect } from 'vitest'
import { checkShortcutConflicts } from '@shared/shortcuts'
import { DEFAULT_SHORTCUTS } from '@shared/constants'

describe('shortcut conflict detection', () => {
  it('reports no conflicts for the defaults', () => {
    expect(checkShortcutConflicts(DEFAULT_SHORTCUTS)).toHaveLength(0)
  })

  it('detects a duplicate accelerator', () => {
    const map = { ...DEFAULT_SHORTCUTS, askAI: DEFAULT_SHORTCUTS.toggleOverlay }
    const conflicts = checkShortcutConflicts(map)
    expect(conflicts.length).toBe(1)
    expect(conflicts[0].action).toBe('askAI')
  })

  it('ignores blank (disabled) shortcuts', () => {
    const map = { ...DEFAULT_SHORTCUTS, askAI: '', copyResponse: '' }
    expect(checkShortcutConflicts(map)).toHaveLength(0)
  })

  it('normalizes whitespace and case', () => {
    const map = { ...DEFAULT_SHORTCUTS, askAI: 'commandorcontrol+shift+SPACE ' }
    const conflicts = checkShortcutConflicts(map)
    expect(conflicts.length).toBe(1)
  })
})
