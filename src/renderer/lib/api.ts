import type { PrashtechAPI } from '@shared/types'

// The preload bridge. Present whenever running inside Electron.
export const api: PrashtechAPI = window.prashtech

export function uid(): string {
  return (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`)
}
