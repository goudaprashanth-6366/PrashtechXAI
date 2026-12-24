import type { ShortcutAction, ShortcutConflict } from './types'

/** Detect duplicate accelerators (conflicts) within a shortcut map. Pure. */
export function checkShortcutConflicts(shortcuts: Record<ShortcutAction, string>): ShortcutConflict[] {
  const seen = new Map<string, ShortcutAction>()
  const conflicts: ShortcutConflict[] = []
  for (const [action, accel] of Object.entries(shortcuts) as [ShortcutAction, string][]) {
    if (!accel) continue
    const norm = accel.toLowerCase().replace(/\s/g, '')
    const existing = seen.get(norm)
    if (existing) {
      conflicts.push({ action, accelerator: accel, conflictsWith: existing })
    } else {
      seen.set(norm, action)
    }
  }
  return conflicts
}
